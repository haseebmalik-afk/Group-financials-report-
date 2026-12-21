#!/usr/bin/env python3
"""Builds data/lock_2027_summary.json (the P&L pages' summary shape) from data/lock_2027.json (full v2.2 lines).
Run at every relock, then: sha256sum data/lock_2027.json > data/lock_2027.sha256"""
import json,hashlib,os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
v=json.load(open(f"{R}/data/lock_2027.json"))
ENT={"group":"group","moon":"moontech","cpx":"itcan_cpx_mars"}
PNL={"sales":"Sales","cos":"Cost of Sales","gp":"Gross Profit","totExp":"Total Expenses","net":"Net Earnings","payroll":"Employee Expenses","legal":"Legal and Professional Expenses","systems":"System Expenses","marketing":"Marketing and Branding","productDev":"Product Development","freelancers":"Freelancer Expenses","creator":"Creator Acquisition","advisory":"Advisory Board Remuneration","interest":"Interest Expense"}
def g(d,k):
    if k in d: return d[k]
    n=lambda s:"".join(c for c in s.lower() if c.isalnum())
    for kk in d:
        if n(kk)==n(k): return d[kk]
    return [0]*12
out={"pnl":{},"cash":{},"source":{"pnl":v["meta"]["source_sheets"]["pnl"],"cash":v["meta"]["source_sheets"]["cashflow"],"lockedOn":v["meta"]["generated"],"version":v["meta"]["version"]}}
for sc in ["realistic","target"]:
    out["pnl"][sc]={}
    for e,ek in ENT.items():
        d=v["pnl"][sc][ek]; out["pnl"][sc][e]={k:[round(x or 0) for x in g(d,lab)] for k,lab in PNL.items()}
CASH={"net":"Net Cashflow","opening":"Opening Cash Balance","closing":"Closing Balance","inflow":"Total Inflows","outflow":"Total outflows","vcIn":"VC- Investment","loanIn":"Loans","loanRepay":"Loan Installment","opsIn":"Cashflow From Operations","opsOut":"Cashflow From Operations #2","financingIn":"Cashflow From Financing"}
for sc in ["realistic","acceleration"]:
    out["cash"][sc]={}
    for e,ek in ENT.items():
        d=v["cashflow"][sc][ek]; out["cash"][sc][e]={k:[round(x or 0) for x in g(d,lab)] for k,lab in CASH.items()}
json.dump(out,open(f"{R}/data/lock_2027_summary.json","w"))
open(f"{R}/data/lock_2027.sha256","w").write(hashlib.sha256(open(f"{R}/data/lock_2027.json","rb").read()).hexdigest()+"\n")
print("ok; group realistic sales",sum(out["pnl"]["realistic"]["group"]["sales"]),"net",sum(out["pnl"]["realistic"]["group"]["net"]),"| target sales",sum(out["pnl"]["target"]["group"]["sales"]))
