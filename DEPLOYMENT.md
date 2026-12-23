# Cloudflare Pages 배포

GitHub에 서비스 소스를 올리고, 운영 브랜치에 Push할 때마다 Pages가 자동 배포하도록 연결합니다.

## GitHub에 처음 올리기

GitHub에서 빈 저장소를 생성합니다. 저장소 이름은 `2026-feels-like-2016`을 사용할 수 있으며 Private도 지원합니다. 기존 프로젝트를 올리므로 GitHub에서 README·라이선스·gitignore를 새로 생성하지 않습니다.

프로젝트 폴더에서 아래 명령을 실행합니다. `YOUR_USERNAME`은 실제 계정 이름으로 바꿉니다.

```powershell
git init
git add .
git commit -m "Initial release"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/2026-feels-like-2016.git
git push -u origin main
```

Git이 사용자 이름과 이메일을 요청하면 본인의 GitHub 커밋 정보를 설정한 후 Commit을 다시 실행합니다. 로그인은 GitHub가 제공하는 인증 절차를 따릅니다.

첫 Commit 전 `git status`로 파일 목록을 확인합니다. 저장소 최상위에 `package.json`, `package-lock.json`, `index.html`, `src/`, `public/`이 있어야 합니다. 프로젝트의 기존 `.gitignore`를 유지합니다. 개인 사진과 생성 영상은 저장소에 넣지 않습니다.

## Pages 연결

1. [Cloudflare 가입](https://dash.cloudflare.com/sign-up) 후 이메일 주소를 인증합니다.
2. 대시보드의 **Workers & Pages → Create application → Continue to Pages / Get started**로 이동합니다.
3. **Import an existing Git repository / Connect to Git**에서 GitHub 저장소를 연결합니다.
4. 아래 값을 입력하고 **Save and Deploy**를 누릅니다.

| 설정 | 값 |
| --- | --- |
| Project name | `2026-feels-like-2016` 또는 사용할 수 있는 이름 |
| Production branch | `main` |
| Framework preset | `None` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | 비워 두기 — 저장소 루트 |
| Build environment variable | `NODE_VERSION=24` |

기본 `pages.dev` 주소를 사용할 수 있으며 도메인 구매, Functions, 백엔드, DB는 필요하지 않습니다. 사이트 방문자는 로그인하지 않습니다.

이미 Direct Upload로 만든 프로젝트는 Git 연동으로 전환할 수 없으므로, Git 연동용 Pages 프로젝트를 새로 만듭니다.

[Git 연동 공식 안내](https://developers.cloudflare.com/pages/get-started/git-integration/), [빌드 설정](https://developers.cloudflare.com/pages/configuration/build-configuration/), [Node 버전](https://developers.cloudflare.com/pages/configuration/build-image/), [Direct Upload 제약](https://developers.cloudflare.com/pages/get-started/direct-upload/)

## 수정 사항 배포

PC에서 수정 사항을 확인한 뒤 변경된 파일을 Commit하고 Push합니다.

```powershell
npm test
npm run build
git add .
git commit -m "Update recap service"
git push
```

로컬 파일 저장만으로는 배포되지 않습니다. 연결된 브랜치에 Push하면 Pages가 새로 빌드하며, 성공하면 공개 주소에 반영됩니다.

**Settings → Build → Branch control**에서 운영 브랜치 자동 배포를 켜고 Preview branches를 `None`으로 설정하면 작업 브랜치의 불필요한 빌드를 줄일 수 있습니다. 미리보기 배포가 필요하면 특정 브랜치만 허용할 수도 있습니다.

무료 플랜의 빌드 한도는 월 500회, 동시 1개이며 개별 빌드는 20분 후 시간 초과 처리됩니다. 방문자의 사진 선택·영상 생성은 브라우저에서 실행되므로 Pages 빌드를 유발하지 않습니다.

[브랜치 배포 제어](https://developers.cloudflare.com/pages/configuration/branch-build-controls/), [무료 한도](https://developers.cloudflare.com/pages/platform/limits/)

## 공개 주소에서 확인

- 소개 → 사진 선택 → 생성 → 완성 영상 → 다운로드 순서로 확인합니다.
- 11장까지는 생성이 비활성이고, 12장 처리가 끝나면 활성인지 확인합니다.
- 한국어/EN을 사진 선택 중·생성 중·완성 후에 바꿔도 사진과 결과가 유지되는지 확인합니다.
- MP4 파일 검증이 끝나면 미리보기를 재생하기 전에도 다운로드가 활성화되는지 확인합니다.
- 사진 교체, 생성 취소·다시 만들기, 탭 전환 후 재시도를 확인합니다.
- 새로고침하면 사진·생성 결과가 사라지는지 확인합니다.
- Network에서 사진·영상 업로드 요청이 없는지 확인합니다. 서비스 JS/CSS 요청은 정상입니다.
- 응답에 `public/_headers`의 Content-Security-Policy가 적용되고 Console에 정책 위반이 없는지 확인합니다. Vite 개발 서버는 Pages 헤더를 적용하지 않습니다.

사진과 영상은 브라우저 메모리에서 처리하며 Cloudflare에는 빌드된 서비스 파일만 배포합니다. 외부 분석 스크립트를 추가하지 않는 구성이므로 Pages Web Analytics도 활성화하지 않습니다.

[헤더 설정](https://developers.cloudflare.com/pages/configuration/headers/), [Web Analytics](https://developers.cloudflare.com/pages/how-to/web-analytics/)

## 모바일 확인

공개된 **HTTPS 주소**를 iPhone Safari와 Android Chrome 등 실제 사용할 기기에서 엽니다. PC의 `127.0.0.1`은 휴대폰에서 PC를 가리키지 않으며, 일반 HTTP LAN 주소는 영상 생성에 필요한 보안 컨텍스트 조건을 충족하지 않습니다.

1. 고정 헤더, 언어 버튼, 월별 사진 카드가 작은 화면에서 잘리는지 확인합니다.
2. 실제 가로·세로 사진 12장으로 MP4 생성·재생·다운로드를 끝까지 진행합니다.
3. 기본 플레이어에서 파일을 재생하고 인스타그램 릴스에서 선택할 수 있는지 확인합니다.
4. 생성 취소·탭 전환·화면 잠금 후 돌아와 다시 만들 수 있는지 확인합니다.

지원 확인 통과가 실제 생성 성공을 보장하지는 않습니다. 브라우저·OS·기기의 인코더와 메모리 상태에 따라 달라집니다. 생성 중에는 화면을 켜 두고 탭을 유지합니다. HEIC를 읽지 못하면 JPEG/PNG를 사용합니다. 다운로드는 파일 앱이나 다운로드 목록에 저장될 수 있으며 사진 앱에 자동 저장되지는 않습니다.

## ZIP으로 직접 업로드할 경우

Git 자동 배포 대신 별도의 Direct Upload 프로젝트가 필요할 때 사용합니다.

```powershell
.\build-release.cmd
```

또는 `npm run release`를 실행합니다. Vite 빌드와 파일 검사를 수행하고 Windows에서는 `release/recap-pages.zip`을 생성합니다. 다른 OS에서는 검증된 `dist/` 폴더를 업로드할 수 있습니다.

ZIP에는 서비스 HTML·해시가 있는 JS/CSS·헤더·라이선스만 들어갑니다. 원본 프로토타입·개발 검증 페이지·사진·영상·소스맵·도구 파일은 허용하지 않습니다. 명령이 실패하면 이전 ZIP을 업로드하지 말고 오류를 해결한 후 다시 생성합니다. `release/manifest.json`은 로컬 확인용 파일 목록입니다.
