"""Refresh validated NAV snapshots. Only this step receives the iFinD credential."""
import calendar
import json
import math
import os
import re
import sys
import threading
import time
import urllib.request as http
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

DAY = timedelta(days=1)
START = dict(x.split(':') for x in (
    '202108:20120720 009534:20200616 019700:20240507 003295:20161115 '
    '001570:20151119 018665:20230823 006961:20190315 013822:20211118 013823:20211118 '
    '008761:20200227 000997:20150210 022434:20241112 000561:20140725 '
    '008632:20191216 007149:20190617 022629:20250428 017085:20230227').split())
FOF = {'017085', '022629'}
GROUPS = [('003295','022434','009534'), ('202108','202110'), ('013822','013823')]
RATIO = '区间复权单位净值增长率'
DD = '最大回撤率'
URL = 'https://api-mcp.51ifind.com:8643/ds-mcp-servers/hexin-ifind-ds-fund-mcp'
CLOSED = json.loads(Path('closed.json').read_text())

def trading(d):
    md = d.strftime('%m%d')
    if str(d.year) not in CLOSED:
        sys.exit('请先补充交易日历 '+str(d.year))
    return d.weekday()<5 and not any(r[:4]<=md<=r[-4:] for r in CLOSED[str(d.year)].split())

def previous(d, n=1):
    while n:
        d -= DAY
        n -= int(trading(d))
    return d

def interval(code, field, end):
    if field=='life':
        return START[code], code!='022434'
    m = int(field[1:])
    if m==0:
        start = end.replace(month=1,day=1)
    elif m==7:
        start = end-6*DAY
    else:
        y,mm = divmod(end.year*12+end.month-1-m,12)
        start = date(y,mm+1,min(end.day,calendar.monthrange(y,mm+1)[1]))+DAY
    return start.strftime('%Y%m%d'), field.startswith('a')

class NoRedirect(http.HTTPRedirectHandler):
    def redirect_request(self,*args):
        return None

class Client:
    def __init__(self):
        self.conn = http.build_opener(NoRedirect)
        self.headers = {'Authorization':os.environ['IFIND_FUND_AUTH'],'Content-Type':'application/json',
                        'Accept':'application/json, text/event-stream'}
        self.seq = 0
        info = self.rpc('initialize',dict(protocolVersion='2025-03-26',capabilities={},
                            clientInfo=dict(name='nav-daily',version='1.0')))
        self.headers['MCP-Protocol-Version'] = info['protocolVersion']
        self.rpc('notifications/initialized',{})

    def rpc(self,method,params):
        self.seq += 1
        body = dict(jsonrpc='2.0',method=method,params=params)
        if not method.startswith('notifications/'):
            body['id'] = self.seq
        with self.conn.open(http.Request(URL,json.dumps(body).encode(),self.headers),timeout=60) as res:
            if res.headers.get('Mcp-Session-Id'):
                self.headers['Mcp-Session-Id'] = res.headers['Mcp-Session-Id']
            if 'id' not in body:
                return
            if 'text/event-stream' not in res.headers.get('Content-Type',''):
                return json.load(res)['result']
            for line in res:
                if line.startswith(b'data:'):
                    event = json.loads(line[5:])
                    if event.get('id')==self.seq:
                        return event['result']
        raise ValueError('No result')

    def query(self,q):
        obj=self.rpc('tools/call',dict(name='get_fund_market_performance',arguments={'query':q}))
        reply=json.loads(obj['content'][0]['text'])
        if obj.get('isError') or reply['code']!=1:
            raise ValueError('MCP response')
        data=reply['data']
        rows=defaultdict(dict)
        labels=[]
        for line in data['answer'].splitlines():
            if not line.strip().startswith('|'):
                continue
            cells=[s.strip() for s in line.strip().strip('|').split('|')]
            if '证券代码' in cells:
                labels=[re.split('[（(]',s)[0] for s in cells]
            elif labels and len(cells)==len(labels):
                row=dict(zip(labels,cells))
                code=row['证券代码'].split('.')[0]
                if not re.fullmatch('[0-9]{6}',code):
                    continue
                for k,v in row.items():
                    if k in rows[code] and rows[code][k]!=v:
                        raise ValueError('ambiguous rows')
                    rows[code][k]=v
        return rows,data['indicators_params']

def number(s):
    value=float(s.rstrip('%'))
    if not math.isfinite(value):
        raise ValueError()
    return value

def extract(row,params,end,start,annual,drawdown):
    if not start:
        if params['净值日期']['交易日期']!=end:
            raise ValueError()
        for k in ('单位净值','日收益率','复权单位净值'):
            if params.get(k,{}).get('交易日期',end)!=end:
                raise ValueError()
        d=datetime.strptime(row['净值日期'],'%Y%m%d').date()
        nav,adj,daily=map(number,(row['单位净值'],row['复权单位净值'],row['日收益率']))
        if row['净值日期']>end or not trading(d) or min(nav,adj)<=0 or daily<=-100:
            raise ValueError()
        return dict(date=str(d),nav=nav,adj=adj,daily=daily)
    for k in ([RATIO,DD] if drawdown else [RATIO]):
        p=params[k]
        if p['起始交易日期']!=start or p['截止交易日期']!=end:
            raise ValueError()
    if params[RATIO]['是否年化']!=('是' if annual else '否'):
        raise ValueError()
    out={'rate':number(row[RATIO])}
    if drawdown:
        out['dd']=abs(number(row[DD]))
        if out['dd']>100:
            raise ValueError()
    return out

thread=threading.local()

def request(task):
    codes,d,start,annual,dd=task
    end=d.strftime('%Y%m%d')
    suffix=('在'+end+'的净值日期、单位净值、复权单位净值、日收益率' if not start else
            start+'-'+end+RATIO+'(是否年化:'+('是' if annual else '否')+')'+('、'+DD if dd else ''))
    result={}
    for attempt in range(3):
        missing=[c for c in codes if c not in result]
        if not missing:
            break
        if attempt:
            time.sleep(2**attempt)
        # Repeating the shorthand can return 区间收益率(年化) without the adjustment basis.
        query=suffix
        if attempt and start:
            query=('查询指标：'+RATIO+'（起始交易日期：'+start+'，截止交易日期：'+end+
                   '，是否年化：'+('是' if annual else '否')+'）'+('、'+DD if dd else ''))
        size=len(missing) if not attempt else max(1,len(missing)//2) if attempt==1 else 1
        for i in range(0,len(missing),size):
            batch=missing[i:i+size]
            try:
                if not getattr(thread,'client',None):
                    thread.client=Client()
                rows,params=thread.client.query(','.join(c+'.OF' for c in batch)+' '+query)
                for code in batch:
                    try:
                        result[code]=extract(rows[code],params,end,start,annual,dd)
                    except (KeyError,ValueError,TypeError,AttributeError):
                        pass
            except Exception as e:
                if getattr(e,'code',None) in (401,403):
                    raise SystemExit('iFinD 授权失败，请检查 IFIND_FUND_AUTH') from None
                print('Retry',type(e).__name__,batch,flush=True)
                thread.client=None
    if len(result)!=len(codes):
        print('::warning::未返回或口径不符',sorted(set(codes)-result.keys()),suffix,flush=True)
    return result

def batches(codes):
    for i in range(0,len(codes),10):
        yield codes[i:i+10]

def quotes(pool,codes,d):
    jobs=[(b,d,None,False,False) for b in batches(codes)]
    return {c:q for group in pool.map(request,jobs) for c,q in group.items()}

def read(key):
    return json.loads(Path(key+'.json').read_text())

def write(key,obj):
    fmt={'indent':2} if key=='performance' else {'separators':(',',':')}
    Path(key+'.json').write_text(json.dumps(obj,ensure_ascii=False,allow_nan=False,**fmt)+'\n')

def add_row(last,q):
    # Keep precision between distributions. The MCP table rounds adjusted NAV to 4 decimals.
    adj=q['adj']
    calc=last[2]*q['nav']/last[1]
    if abs(calc-adj)<=0.000051 and abs((calc/last[2]-1)*100-q['daily'])<0.00011:
        adj=round(calc,10)
    if abs((adj/last[2]-1)*100-q['daily'])>0.02:
        raise ValueError('Daily return and adjusted NAV disagree')
    return [q['date'],q['nav'],adj,q['daily']]

def run(pool,target,verify):
    old,series,history=map(read,['performance','series','history'])
    if len(old)!=24 or len(series)!=18:
        sys.exit('份额清单不完整')
    backfill=os.getenv('BACKFILL')=='true' and not verify
    expected={c:str(previous(target,2) if c in FOF else target) for c in old}
    codes=[c for c in old if not backfill or old[c]['date']<expected[c]]
    if not codes:
        print('所有份额均已更新，无需补取',target,flush=True)
        return
    current=quotes(pool,codes,target)
    print('查询交易日',target,'返回份额',len(current),'/',len(codes),flush=True)
    if not current:
        sys.exit('没有可用净值，停止发布')
    needed=defaultdict(list)
    pending=set()
    candidates={}
    for code in codes:
        row=old[code]
        q=current.get(code)
        if not q or q['date']<expected[code]:
            pending.add(code)
        if not q or q['date']<row['date']:
            pending.add(code)
            continue
        if q['date']==row['date'] and not verify and all(q[k]==row[k] for k in ['nav','daily']):
            continue
        d=date.fromisoformat(q['date'])
        candidates[code]=q
        if code in series:
            x=previous(d)
            while str(x)>row['date']:
                needed[x].append(code)
                x=previous(x)
        if d!=target:
            needed[d].append(code)
    dated={target:current}
    for d,codes in needed.items():
        dated[d]=quotes(pool,codes,d)
    fresh={}
    updates={}
    tasks=defaultdict(list)
    for code,q in candidates.items():
        row=old[code]
        d=date.fromisoformat(q['date'])
        actual=dated[d].get(code)
        if not actual or actual['date']!=str(d) or actual['nav']!=q['nav'] or actual['daily']!=q['daily']:
            pending.add(code)
            continue
        if code in series:
            rows=[r for r in series[code] if r[0]<str(d)]
            try:
                for t in sorted(t for t in dated if rows[-1][0]<str(t)<=str(d)):
                    item=dated[t][code]
                    if item['date']!=str(t) or str(previous(t))!=rows[-1][0]:
                        raise ValueError()
                    rows.append(add_row(rows[-1],item))
            except (ValueError,KeyError):
                pending.add(code)
                continue
            updates[code]=rows
        fresh[code]={k:actual[k] for k in ['date','nav','daily']}
        for field in row.keys()-{'date','nav','daily','dd'}:
            start,annual=interval(code,field,d)
            tasks[field,d,start,annual,field=='a12' and 'dd' in row].append(code)
    jobs=[(field,(b,*params)) for (field,*params),codes in tasks.items() for b in batches(codes)]
    print('复核份额',len(fresh),'区间查询批次',len(jobs),flush=True)
    for (field,task),res in zip(jobs,pool.map(request,[job for field,job in jobs])):
        for c,values in res.items():
            fresh[c][field]=values['rate']
            if 'dd' in values:
                fresh[c]['dd']=values['dd']
    for c in list(fresh):
        if fresh[c].keys()!=old[c].keys():
            print('::warning::字段缺失',c,sorted(old[c].keys()-fresh[c].keys()))
            pending.add(c)
            del fresh[c]
    for group in GROUPS:
        if len({fresh.get(c,old[c])['date'] for c in group})>1:
            for c in group:
                fresh.pop(c,None)
            pending.update(group)
    if verify:
        for c,row in fresh.items():
            if row['date']==old[c]['date']:
                diff=[k for k in row if k!='date' and abs(row[k]-old[c][k])>0.00011]
                if diff:
                    print('对照差异',c,diff)
                    pending.add(c)
        if pending or len(fresh)!=len(old):
            sys.exit('全量对照未通过 '+','.join(sorted(pending)))
        print('全量对照通过',len(fresh),'份额',flush=True)
    changed=[]
    for c,row in fresh.items():
        if row==old[c]:
            continue
        old[c]=row
        changed.append(c)
        if c in updates:
            series[c]=updates[c]
            if c=='011109':
                history.update({r[0]:r[1] for r in updates[c]})
    print('更新份额',changed,'待补取',sorted(pending),flush=True)
    if pending:
        print('::warning::保留原披露日期，待补取 '+','.join(sorted(pending)))
    if changed and not verify:
        write('performance',old)
        write('series',series)
        write('history',history)
    if os.getenv('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'],'a') as f:
            print('交易日',target,'更新',len(changed),'待补取',','.join(sorted(pending)) or '无',file=f)
            for c in sorted(old):
                print('-',c,old[c]['date'],file=f)
    if pending and backfill:
        Path('pending.flag').touch()

if __name__=='__main__':
    now=datetime.now(timezone(timedelta(hours=8)))
    day=now.date()
    if now.hour<15 or not trading(day):
        day=previous(day)
    with ThreadPoolExecutor(max_workers=3) as pool:
        run(pool,day,'--verify' in sys.argv)
