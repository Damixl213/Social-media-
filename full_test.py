#!/usr/bin/env python
import requests
import json

BASE = 'http://localhost:8000/api'

print('\n' + '=' * 70)
print('COMPLETE FACT-CHECK BOT TESTING')
print('=' * 70)

# Register new user
username = f'testuser_{int(__import__("time").time())}'
password = 'testpass123'
email = f'{username}@test.com'

print(f'\n1. REGISTER USER: {username}')
print('-' * 70)
r = requests.post(f'{BASE}/users/register/', json={
    'username': username,
    'password': password,
    'email': email
})
print(f'Status: {r.status_code}')
print(f'Response: {r.json()}')

# Login
print(f'\n2. LOGIN')
print('-' * 70)
r = requests.post(f'{BASE}/token/', json={
    'username': username,
    'password': password
})
token = r.json()['access']
print(f'OK - Token obtained')
headers = {'Authorization': f'Bearer {token}'}

# Test multiple claims
print(f'\n3. TEST DIFFERENT CLAIMS')
print('-' * 70)

claims = [
    {
        'claim': 'The moon landing was fake and never happened',
        'expected': 'misinformation'
    },
    {
        'claim': 'The Earth orbits around the Sun',
        'expected': 'legitimate'
    },
    {
        'claim': 'The government is hiding aliens from us',
        'expected': 'conspiracy'
    },
    {
        'claim': 'Water boils at 100 degrees Celsius at sea level',
        'expected': 'legitimate'
    },
    {
        'claim': 'Vaccines contain microchips for tracking people',
        'expected': 'misinformation'
    },
]

for i, test in enumerate(claims, 1):
    print(f'\n  Claim {i}: {test["claim"][:60]}...')
    r = requests.post(f'{BASE}/moderation/verify-claim/', 
                     json={'claim': test['claim']}, 
                     headers=headers)
    if r.status_code == 201:
        resp = r.json()
        print(f'    ✓ is_fake: {resp["is_fake"]}')
        print(f'    ✓ confidence: {resp["confidence_score"]}')
        print(f'    ✓ category: {resp["category"]}')
        print(f'    ✓ remaining: {resp["remaining_queries"]}')
    else:
        print(f'    ✗ Error {r.status_code}')

# Check subscription
print(f'\n4. CHECK SUBSCRIPTION')
print('-' * 70)
r = requests.get(f'{BASE}/moderation/subscription/', headers=headers)
if r.status_code == 200:
    sub = r.json()
    print(f'Tier: {sub["tier"]}')
    print(f'Prompts used: {sub["prompts_used_this_month"]}/5')
    print(f'Premium: {sub["is_premium"]}')
else:
    print(f'Error: {r.status_code}')

# View history
print(f'\n5. VIEW VERIFICATION HISTORY')
print('-' * 70)
r = requests.get(f'{BASE}/moderation/verifications/', headers=headers)
if r.status_code == 200:
    verifications = r.json()
    print(f'Total verifications: {len(verifications)}')
    if verifications:
        latest = verifications[0]
        print(f'\nLatest verification:')
        print(f'  Claim: {latest["claim"][:60]}...')
        print(f'  Category: {latest["category"]}')
        print(f'  Created: {latest["created_at"]}')
else:
    print(f'Error: {r.status_code}')

# Test query limit
print(f'\n6. TEST QUERY LIMIT (Try 1 more query)')
print('-' * 70)
r = requests.post(f'{BASE}/moderation/verify-claim/', 
                 json={'claim': 'Test claim for limit'}, 
                 headers=headers)
if r.status_code == 201:
    resp = r.json()
    remaining = resp.get('remaining_queries')
    print(f'OK - Remaining queries: {remaining}')
    if remaining == 0:
        print('\n  NEXT QUERY WILL BE BLOCKED!')
        r2 = requests.post(f'{BASE}/moderation/verify-claim/', 
                          json={'claim': 'Another test'}, 
                          headers=headers)
        if r2.status_code == 429:
            print('  ✓ Query limit enforced (429)')
            print(f'  Error: {r2.json()["error"][:80]}...')
else:
    print(f'Error: {r.status_code}')

print('\n' + '=' * 70)
print('✅ ALL TESTS COMPLETE!')
print('=' * 70 + '\n')
