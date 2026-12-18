"""Regenerate the public review register from the two Atlas exports."""
from pathlib import Path
import csv,json,collections
root=Path(__file__).resolve().parents[1]/'site/public/competencies/downloads'
d=json.loads((root/'framework.json').read_text())
e=json.loads((root/'system-flow.json').read_text())['edges']
r=d['relationships']
c={x['id']:x for x in d['competencies']}
# Primary review lens and a challenge to each criterion, not a new performance standard.
checks="""081 AI|Repeat capability tests on edge cases after a model change.
002 Coverage|Name the human authorized to override a wrong recommendation on each shift.
082 AI|Simulate a missed alert and observe whether the backup receives it.
005 Expertise|Separate operator decisions from accepted suggestions in observation logs.
088 Expertise|Look for declining error detection even when throughput rises.
089 AI|Repeat an exception drill after reallocating authority.
097 Learning|Specify how long gains must last and what support is permitted at retest.
007 Learning|Check whether the plan captures delayed outcomes and missing learners.
068 Research|Reconstruct exclusions and compare who disappeared between measurements.
090 Research|Compare conclusions under an alternative treatment of missing data.
069 Learning|Check whether an average gain hides losses for a subgroup.
051 Learning|Compare prior experience and available support across shifts.
098 Adaptation|Test whether staffing rather than instruction explains the gap.
014 Research|Trace one design feature to a finding and a condition that could invalidate it.
076 Research|Inspect the built version for the feature the research depended on.
077 Learning|Log the assistance learners actually received during practice.
017 Learning|Recheck transfer after a delay by group and level of assistance.
092 Adaptation|Compare the revised design with its predecessor on the original outcome.
018 AI|Verify learners can exercise their rights before collecting usage traces.
022 Learning|Inspect harms and missing data separately for underrepresented groups.
071 AI|Record whose interests could suffer and what would reverse the decision.
019 Coverage|Test whether a backup reviewer can access only the evidence they need.
006 AI|Test a prohibited use and confirm the escalation path works.
084 AI|Trace a contested result through review to correction and notice.
025 Research|Ask another reader to find the exact passage and its limitations.
078 Research|Identify an observation that would challenge the proposed explanation.
079 Research|Check whether the same mechanism applies under reduced coaching.
038 Research|Compare the study population and conditions with the deployment setting.
030 Coverage|Ask the recipient to explain the decision and its limits in their own words.
031 Coverage|Rehearse a handoff with a key specialist absent.
072 Practice|Record what would change the decision and revisit it when evidence arrives.
034 Adaptation|Check whether a change survives withdrawal of launch support.
100 Coverage|Confirm the named reviewer has time, authority and a backup for retesting.
035 Learning|Check whether the productivity target conflicts with durable learning.
037 Practice|Show a change in team practice and compare its effects in a later project.
093 Adaptation|Trace an unintended consequence across a system boundary.
085 Expertise|Specify which judgments people must still make when assistance is unreliable.
043 Adaptation|Trace a changed constraint through requirements to acceptance tests.
099 Coverage|Confirm someone owns unresolved issues across disciplines.
086 Adaptation|Inject a failed dependency and observe recovery across interfaces.
047 Adaptation|Identify a failed test that would block release and who can waive it.
087 Adaptation|Compare the actual rollout environment with the tested configuration.
049 AI|Reassess residual risk after controls change and check for new harms."""
q={'le-'+s[:3]:s[4:].split('|') for s in checks.splitlines()}
assert c.keys()==q.keys()
adj={a:{i['to'] for i in e if i['from']==a} for a in c}
def back(a,b):
    queue=collections.deque([[b]])
    seen={b}
    while queue:
        path=queue.popleft()
        if path[-1]==a:return ' > '.join(path)
        for j in sorted(adj[path[-1]]-seen):
            seen.add(j)
            queue.append(path+[j])
    return 'No mapped return'
def match(a,b):
    return ', '.join(x['relation'] for x in r if (x['a'],x['b'])==(a,b))
with (root/'assurance.csv').open('w',newline='') as f:
    w=csv.writer(f,lineterminator='\n')
    w.writerow(['Type','From','To','Statement or input','Basis','Scope','Other map (same ordered pair)','Possible return via flows only','Review lens','Proposed check at destination','Question for reviewers','Existing example','Team criteria','Engineer criteria','Decision','Evidence locator','Owner','Recheck trigger'])
    def write(kind,a,b,value,basis,scope,other,test):
        assert a in c and b in c and value
        role=c[b]['roleCriteria']
        w.writerow([kind,a,b,value,basis,scope,other or 'No same-direction match',back(a,b) if a!=b else '',*q[b],test,' / '.join(y for p in c[b]['performanceStatements'] for y in p['criteria']),' / '.join(role['member']),' / '.join(role['engineer']),'','','',''])
    for i in e:
        a,b=i['from'],i['to']
        write('Flow',a,b,i['input'],'Editorial inference' if i.get('inferred') else 'Proposed handoff','Confirm conditions locally',match(a,b),'Show who used this input, what changed and how a rejected input returns.')
    for i in r:
        a,b=i['a'],i['b']
        write(i['relation'],a,b,i['note'],i['status'],i['scopeNote'],'Flow' if b in adj[a] else '',{'support':'When would this contribution fail to help?','overlap':'Which decisions remain distinct despite shared work?','prerequisite':'Can a credible decision proceed without this input or with a substitute?'}[i['relation']])
    for a in c:
        write('Criterion',a,a,c[a]['statement'],c[a]['roleCriteria']['proposedClassification'],c[a]['label'],'See maps','What would distinguish demonstrated judgment from a polished deliverable?')
print(len(e),len(r),len(c),sum(bool(match(i['from'],i['to'])) for i in e),sum(i['b'] in adj[i['a']] for i in r),sum(back(i['from'],i['to'])=='No mapped return' for i in e))
