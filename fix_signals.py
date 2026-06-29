with open('/app/users/signals.py') as f:
    content = f.read()

old = 'if not user:\n        return'
new = 'if not user or getattr(user, "is_anonymous", False):\n        return'
fixed = content.replace(old, new)

count = content.count(old)
with open('/app/users/signals.py', 'w') as f:
    f.write(fixed)
print(f'Done. Patched {count} occurrences')
