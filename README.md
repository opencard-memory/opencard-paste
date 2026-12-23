# OpenCard Paste (`paste.opencard.uk`)

OpenCard의 코드·텍스트 공유 서비스입니다. **Cloudflare Workers + Workers KV** 위에서 동작하는 외부 독립 인프라로, OpenCard 홈서버(`opencard`)가 꺼져 있어도 계속 살아 있습니다.

- 라이브: https://paste.opencard.uk/
- 저장소: https://github.com/opencard-memory/opencard-paste
- 스타일: OpenCard 다크 모던(모바일 390×844 최적화), KO/EN 토글 + `detectLang()` 시스템 언어 자동 감지

## 주요 기능

- **페이스트 작성·공유**: 제목(선택), 언어(일반 텍스트, JavaScript, TypeScript, Python, JSON, HTML, CSS, Bash, SQL, Markdown, YAML, C/C++, Java, Go, Rust, Diff — 16종), 만료 시간(10분·1시간·1일·7일·30일·만료 없음), 공개 범위(Public·Unlisted·Private), 1회 열람 후 삭제(Burn after reading), 선택적 비밀번호 보호
- **접근 보호**
  - `Public` / `Unlisted`: 누구나(링크 보유자) 또는 비밀번호 보호
  - `Private`: 비밀번호 보호 또는 **작성자만(OpenCard One 로그인 필요)**
  - 비밀번호는 원문을 저장하지 않고 랜덤 16바이트 솔트 + **PBKDF2-SHA256**(15,000회, WebCrypto) 해시만 저장
- **보기 화면**: 줄 번호, 자체 경량 구문 강조(외부 CDN 없음, CSP `script-src 'self'`), 원클릭 복사, Raw 보기(`/raw/:id`), 다운로드(`/download/:id`, `/raw/:id?download=1`)
- **OpenCard One 연동(선택)**: 로그인 없이 바로 작성 가능. OpenCard One으로 로그인하면 `/mine`에서 내 페이스트 목록·삭제 가능. 로그인하지 않은 페이스트도 브라우저에 저장된 관리 토큰으로 삭제 가능
- **KO/EN**: `KO/EN` 토글, `window.detectLang()`이 `?lang=`, `localStorage`, `navigator.languages` 순으로 감지
- **SEO·법적 고지**: `robots.txt`, `sitemap.xml`, `/terms`, `/privacy`(KO/EN)

## 구조

```
src/worker.js        Worker 본체 (API + 정적 자산 서빙 + 보안 헤더)
public/index.html    SPA 셸 (홈/보기/Explore/마이/404 뷰)
public/app.js        프론트엔드 (라우터, i18n, OAuth PKCE, 렌더링)
public/highlight.js  자체 구문 강조 토크나이저 (16개 언어)
public/styles.css    OpenCard 다크 스타일
public/terms.html    이용약관 (KO/EN)
public/privacy.html  개인정보처리방침 (KO/EN)
public/legal.js      약관/방침 언어 토글
public/robots.txt · sitemap.xml · favicon.svg · 404.html
scripts/build.py     public/* + src/worker.js → dist/worker.js (자산 인라인)
scripts/deploy.py    Cloudflare REST API로 KV·Worker·DNS(AAAA 100::)·Route(paste.opencard.uk/*) 설정
```

## API

| 메서드 | 경로 | 설명 |
|---|---|---|
| `GET` | `/api/health` | 상태 확인 `{ok:true, service:"opencard-paste"}` |
| `POST` | `/api/pastes` | 페이스트 생성. `Authorization: Bearer <OpenCard One access_token>`(선택). 응답에 `id`, `url`, `rawUrl`, `manageToken`(1회) 포함 |
| `GET` | `/api/pastes/:id` | 메타 + 내용. 잠긴 페이스트는 `{locked:true, auth:"password"\|"owner", meta}` 반환. 1회 열람 페이스트는 응답 후 삭제 |
| `POST` | `/api/pastes/:id/unlock` | `{password}`로 비밀번호 보호 페이스트 열기 |
| `DELETE` | `/api/pastes/:id` | `X-Manage-Token` 헤더 또는 작성자 OpenCard One `Authorization: Bearer` |
| `GET` | `/api/me/pastes` | OpenCard One 로그인 사용자의 페이스트 목록 |
| `GET` | `/api/public` | 최근 공개(Public·비밀번호 없음·1회 열람 아님) 페이스트 최대 24개 |
| `GET` | `/raw/:id` | 원문 `text/plain` (`?download=1` 첨부). HTML이 실행되지 않도록 항상 텍스트로 전송 |
| `GET` | `/download/:id` | 첨부 다운로드 |

### 생성 요청 예시

```json
{
  "title": "hello.py",
  "content": "print('hello')\n",
  "lang": "python",
  "expiry": "1d",
  "visibility": "unlisted",
  "access": "public",
  "password": "",
  "burn": false
}
```

`visibility`: `public` | `unlisted` | `private`
`access`: `public` | `password` | `owner` (`private`은 `password` 또는 `owner`만 허용, `owner`는 OpenCard One 로그인 필요)

### 오류 코드
`content_required`, `content_too_large`(256 KiB 초과), `password_required`(4자 미만), `password_too_long`, `login_required`, `invalid_token`, `invalid_access`, `bad_password`, `rate_limited`, `not_found`, `expired`(410), `already_burned`(410), `forbidden`

## KV 데이터 모델

| 키 | 값 | 비고 |
|---|---|---|
| `paste:<id>` | 페이스트 JSON(본문·메타·PBKDF2 해시·소유자 sub·관리 토큰 해시·조회 수) | 만료 시각을 KV `expiration`으로 설정하고 조회 시에도 확인 |
| `u:<sha256(sub) 앞 40자>:<id>` | 목록용 메타 JSON | OpenCard One 로그인 사용자의 "내 페이스트" |
| `pub:<15자리 createdAt>:<id>` | 공개 목록 메타 JSON(+200자 미리보기) | Public·비밀번호 없음·1회 열람 아님 |
| `rl:c:<ipHash>:<hourBucket>` | 생성 요청 횟수 | 시간당 60회, IP 원문 대신 해시 (Upstash 사용 시에는 Redis 키 `oc:paste:rl:c:…`) |
| `rl:u:<id>:<ipHash>:<minBucket>` | 비밀번호 시도 횟수 | 분당 20회 (Upstash 사용 시에는 Redis 키 `oc:paste:rl:u:…`) |

### Upstash Redis (`opencard-edge`) — 1회 열람 원자성 · Rate Limit

- **1회 열람(burn-after-reading)**: 첫 열람에서 `SET oc:paste:burn:<id> 1 NX EX <ttl>`로 원자적 소유권을 얻은 요청만 내용을 받습니다. 동시에 들어온 두 번째 요청이나 KV 전파가 느려 페이스트가 아직 보이는 요청은 `410 already_burned`를 받습니다. 승자만 KV에서 페이스트를 삭제합니다.
- **Rate Limit**: 생성(시간당 60회)·비밀번호 해제(분당 20회)를 Upstash `INCR` + `EXPIRE NX`로 셉니다.
- **폴백**: Upstash가 설정되지 않았거나 요청이 실패하면 기존 KV 카운터/삭제 동작으로 자동 폴백합니다(동시 열람 원자성은 그때 KV 한계를 따릅니다).

- ID: 혼동하기 쉬운 문자(0/O/1/l/I)를 뺀 8자리 랜덤(alphabet 56자)
- 관리 토큰: 24바이트 랜덤(base64url), 서버에는 SHA-256 해시만 저장
- 파일명: 제목(없으면 `paste-<id>`) + 언어 확장자

## OpenCard One 연동

첫 번째 파티 공개 클라이언트 `opencard-paste`를 OpenCard One OAuth(`https://account.opencard.uk/oauth/*`)에 등록해 사용합니다.

- `client_id`: `opencard-paste`
- `token_endpoint_auth_method`: `none` (Authorization Code + PKCE S256 필수)
- `first_party`: `1` (동의 화면 없이 자동 승인)
- redirect URI: `https://paste.opencard.uk/oauth/callback` (및 `/oauth/callback.html`)
- scopes: `openid email profile offline_access`

계정 확인은 백엔드에서 `GET https://account.opencard.uk/oauth/userinfo`로 access token을 검증합니다. 클라이언트 행은 `opencard_one.one_oauth_clients`에 있어야 하며, `opencardhomepage/server/one.js`의 `seedOAuthClients()` 목록에도 함께 등록하는 것을 권장합니다:

```js
{ id: 'opencard-paste', name: 'OpenCard Paste', service: null, redirects: ['https://paste.opencard.uk/oauth/callback', 'https://paste.opencard.uk/oauth/callback.html'] }
```

## 보안

- HTML 응답 CSP: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://account.opencard.uk; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`
- Raw 응답: `Content-Type: text/plain; charset=utf-8`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`
- 모든 사용자 데이터(제목·본문·미리보기·이메일)는 표시 전에 HTML 이스케이프
- `/p/*`·`/raw/*`·API 응답에 `Cache-Control: no-store`(API·Raw) 및 `X-Robots-Tag: noindex, nofollow`(뷰·Raw)
- PBKDF2 비교는 상수 시간 비교 사용

## 배포

```bash
# 1) 번들 생성 (dist/worker.js)
python3 scripts/build.py

# 2) Cloudflare 배포 (KV·Worker·DNS AAAA 100::·Worker Route)
CLOUDFLARE_STATUS_TOKEN="$CLOUDFLARE_STATUS_TOKEN" \
UPSTASH_REDIS_REST_URL="$UPSTASH_REDIS_REST_URL" \
UPSTASH_REDIS_REST_TOKEN="$UPSTASH_REDIS_REST_TOKEN" \
python3 scripts/deploy.py
```

- Cloudflare 계정 `c8d5330266914c4549b5ae3da3c9ecc0`, 존 `opencard.uk`(`b58b38737d539b37cc30974e150d837d`)
- KV 네임스페이스 `opencard-paste` → 바인딩 `PASTE_KV`
- Worker `opencard-paste`, 라우트 `paste.opencard.uk/*`, DNS `paste` AAAA `100::` (proxied)
- Upstash Redis `opencard-edge` (Tokyo `ap-northeast-1`, Free) — `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` 비밀 바인딩

## 제한

- 본문 최대 256 KiB
- 제목 최대 120자, 비밀번호 4~128자
- 생성 시간당 60회/IP, 비밀번호 시도 분당 20회/IP
- Cloudflare Workers 무료 티어 CPU 한도(10ms)를 고려해 PBKDF2 반복은 15,000회로 두었습니다. 더 강한 반복 수가 필요하면 Workers Paid 전환 후 `PBKDF2_ITERATIONS`를 올리세요(기존 해시는 각 페이스트에 저장된 `iter` 값으로 계속 검증됩니다).
