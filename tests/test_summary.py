from backend.services.summary import summarize

def test_forecast():
    s=summarize(dict(path_count=2,forecast=0,history=[],cut=['E5'],cut_cost=3))
    assert (s['score'],s['before'],s['after'],s['measured'])==(67,67,0,False)

def test_measured():
    s=summarize(dict(path_count=0,forecast=0,history=[dict(kind='apply-plan',old_count=3)],cut=[],cut_cost=0))
    assert (s['score'],s['before'],s['after'],s['measured'])==(0,100,0,True)
