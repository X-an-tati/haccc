"""Descriptive score for the fixed synthetic model, not a real security rating."""
def summarize(snapshot):
    count = snapshot['path_count']
    history = snapshot['history']
    latest = history[0] if history else {}
    score = lambda n: round(100 * n / 3)
    measured = latest.get('kind') in ('apply', 'apply-plan') and latest.get('old_count') is not None
    return {'score': score(count), 'before': score(latest['old_count']) if measured else score(count),
            'after': score(count if measured else snapshot['forecast']),
            'measured': measured, 'max_paths': 3, 'model_only': True,
            'recommended_controls': snapshot['cut'], 'control_cost': snapshot['cut_cost']}
