#!/usr/bin/env python3
"""Chỉ cho Cloudflare vào app Rivo: thêm middleware Traefik ipAllowList (dải IP Cloudflare) vào mọi router của app trên Coolify.

Vì sao: origin nhận CF-Connecting-IP để rate limit theo IP thật (ADR-016); nếu ai đó gọi thẳng IP server thì giả được header đó.
Chạy lại khi Cloudflare đổi dải IP (https://www.cloudflare.com/ips) hoặc sau khi đổi domain app trong Coolify.

Dùng: COOLIFY_TOKEN=<token API> python3 scripts/cf-allowlist.py <app-uuid> [<app-uuid> ...]
Sau đó restart app trong Coolify (hoặc POST /applications/<uuid>/restart) để nhãn mới có hiệu lực.
"""
import base64, ipaddress, json, os, sys, urllib.request

API = os.environ.get('COOLIFY_API', 'https://coolify.mndev.io/api/v1')


def call(method, path, body=None):
    headers = {'Content-Type': 'application/json', 'User-Agent': 'rivo-cf-allowlist'}
    if os.environ.get('COOLIFY_TOKEN'):
        headers['Authorization'] = 'Bearer ' + os.environ['COOLIFY_TOKEN']
    req = urllib.request.Request(API + path, method=method, headers=headers, data=json.dumps(body).encode() if body else None)
    with urllib.request.urlopen(req) as res:
        return json.loads(res.read() or b'null')


def cloudflare_ranges():
    out = []
    for v in ('ips-v4', 'ips-v6'):
        req = urllib.request.Request('https://www.cloudflare.com/' + v, headers={'User-Agent': 'rivo-cf-allowlist'})
        with urllib.request.urlopen(req) as res:
            out += [str(ipaddress.ip_network(x)) for x in res.read().decode().split()]  # kiểm tra định dạng
    if len(out) < 10:
        sys.exit('danh sách IP Cloudflare bất thường, dừng')
    return out


def with_allowlist(labels, uuid, ranges):
    mw = f'cf-only-{uuid}'
    out = []
    for line in labels:
        if line.startswith(f'traefik.http.middlewares.{mw}.'):
            continue
        key, _, val = line.partition('=')
        if key.startswith('traefik.http.routers.') and key.endswith('.middlewares'):
            line = f"{key}={','.join([mw] + [p for p in val.split(',') if p and p != mw])}"
        out.append(line)
    routers = {l.split('.')[3] for l in out if l.startswith('traefik.http.routers.')}
    for r in sorted(routers):
        if not any(l.startswith(f'traefik.http.routers.{r}.middlewares=') for l in out):
            out.append(f'traefik.http.routers.{r}.middlewares={mw}')
    out.append(f"traefik.http.middlewares.{mw}.ipallowlist.sourcerange={','.join(ranges)}")
    return out


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    ranges = cloudflare_ranges()
    for uuid in sys.argv[1:]:
        app = call('GET', f'/applications/{uuid}')
        labels = base64.b64decode(app['custom_labels']).decode().splitlines()
        new = with_allowlist(labels, uuid, ranges)
        # Tắt "Coolify tự sinh nhãn" để nhãn này không bị ghi đè; đổi domain sau này phải chạy lại script.
        call('PATCH', f'/applications/{uuid}', {
            'custom_labels': base64.b64encode('\n'.join(new).encode()).decode(),
            'is_container_label_readonly_enabled': False,
        })
        print(f"{app['name']}: {len(ranges)} dải IP Cloudflare, cần restart")


if __name__ == '__main__':
    main()
