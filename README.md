# 2026 feels like 2016.

[한국어](README.md) · [English](README.en.md)

월별 사진 12장으로 만드는, 2016년 아이폰 사진 앱 감성의 2026 리캡.
사진을 한 장씩 골라 18초의 세로 영상으로 간직하세요.

## 사용 방법

1. 첫 화면에서 예시 영상을 확인합니다.
2. 1월부터 12월까지 사진을 한 장씩 선택합니다.
3. **영상 만들기**를 눌러 브라우저에서 영상을 생성합니다.
4. 완성된 영상을 확인하거나 바로 **MP4 다운로드**로 저장합니다.

사진은 생성 전에 교체할 수 있습니다. 완성 화면에서 편집으로 돌아가도 선택한 사진은 유지됩니다.

## 특징

- 구형 iOS 사진 앱 UI, 월별 날짜, 썸네일 스트립과 수평 스와이프
- 은은한 구형 카메라 색감·옅은 따뜻한 틴트와 고정된 2026 템플릿
- 1080 × 1920 · 9:16 · 30FPS · H.264 MP4 · 18초 · 무음
- 로그인·워터마크 없이 무료 이용
- 모바일 화면 지원, 한국어·영어 전환

브라우저의 선호 언어에 따라 한국어 또는 영어를 표시하며, 헤더에서 언제든 바꿀 수 있습니다.
언어를 바꿔도 사진과 생성 결과는 유지됩니다. 영상 템플릿의 영어 문구는 고정입니다.

## 개인정보

사진 처리와 영상 생성은 브라우저 메모리 안에서 수행합니다.
사진·영상·파일명을 외부 서버에 전송하지 않으며, localStorage·IndexedDB 등에 저장하지 않습니다.
분석 스크립트나 외부 폰트 서버 요청을 사용하지 않습니다. 서비스 글꼴은 배포 파일에 포함해 제공합니다.

새로고침하거나 탭을 닫으면 선택한 사진과 생성 결과가 사라집니다. 다운로드한 MP4는 기기에 남습니다.

## 로컬 실행

Node.js 24를 권장합니다. 지원 범위는 Node.js 20.19 이상인 20.x, 또는 22.12 이상입니다.

```sh
npm ci
npm run dev
```

터미널에 표시된 로컬 주소를 엽니다. Windows에서는 의존성 설치 후 `start-dev.cmd`로 실행할 수도 있습니다.

```sh
npm test
npm run build
npm run preview
```

- `npm test`: 템플릿 프레임, 사진 처리, 재생, 생성·취소, 화면 전환과 언어 전환 검증
- `npm run build`: 자동 테스트 → 정적 빌드 → 배포 파일 검사, 출력은 `dist/`
- `npm run build:checks`: 개발 전용 검증 페이지를 `.cache/checks-dist/`에 생성
- `npm run release`: 배포 파일 검사와 Windows 업로드용 ZIP 생성

개발 서버의 `/tests/visual.html`에서 영상 레퍼런스 비교를, `/tests/encoding.html`에서 실제 MP4 인코딩·디코딩을 확인할 수 있습니다. 검증 페이지는 서비스 배포본에 포함되지 않습니다.

서비스의 모든 화면 글씨는 **그리운 2019년도 아영의 손글씨 Regular**로 표시합니다. 원본 TTF를 같은 출처에서 제공하며, 영상 템플릿은 기존 글꼴을 사용합니다. 배포본에는 선택된 아영 폰트만 포함됩니다.

## Cloudflare Pages 배포

GitHub 저장소를 연결하고 다음 값을 사용합니다.

| 설정 | 값 |
| --- | --- |
| Production branch | `main` |
| Framework preset | `None` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | 저장소 루트 |
| Build environment variable | `NODE_VERSION=24` |

운영 브랜치에 Push하면 자동으로 다시 빌드·배포됩니다. Functions, 백엔드, DB는 필요하지 않습니다.
자세한 GitHub 명령어와 배포·실기기 확인 방법은 [배포 안내](DEPLOYMENT.md)에 있습니다.

## 브라우저 호환성

영상 생성에는 HTTPS 또는 localhost, Canvas 2D와 WebCodecs H.264 인코딩 지원이 필요합니다.
앱은 목표 출력 설정을 확인하며, 지원하지 않는 환경에서는 안내를 표시합니다.
실제 생성 가능 여부는 브라우저·OS·기기의 인코더와 사용 가능한 메모리에 따라 달라집니다.

생성 중에는 화면을 켜 두고 같은 탭을 유지하세요. 화면을 떠나면 생성을 취소하고 재시도할 수 있습니다.
HEIC를 읽지 못하는 브라우저에서는 JPEG/PNG를 사용하세요. 모바일 저장 위치는 브라우저에 따라 다르며 사진 앱에 자동으로 저장되지는 않습니다.

## 프로젝트 구조

```text
index.html              서비스 화면
src/
  i18n.js               한국어·영어 문구 및 언어 전환
  styles.css            서비스 반응형 스타일
  photos.js             로컬 사진 디코딩
  photo-look.js         카메라 색감 처리
  state.js              월별 사진과 메모리 수명 관리
  preview.js            Canvas 미리보기 재생
  flow.js               단계별 화면 전환
  renderer/             고정 영상 템플릿과 타임라인
  export/               WebCodecs·Mediabunny MP4 생성
public/                 정적 헤더와 오픈소스 고지
scripts/                개발·배포 파일 검사 도구
tests/                  자동 테스트와 브라우저 검증 페이지
recap-prototype.html    보존된 원본 디자인 레퍼런스
```

원본 프로토타입은 서비스 코드와 별도로 보존합니다. `node_modules/`, `dist/`, `release/`, `.cache/`, `.tools/`는 Git 추적 대상에서 제외됩니다.

## 라이선스 및 폰트 정보

MP4 생성에는 [Mediabunny](https://mediabunny.dev/) 1.66.8 (MPL-2.0)을 사용합니다.
라이선스와 정확한 버전의 소스 안내는 [public/licenses](public/licenses/)에 있으며 배포본에도 포함됩니다.

서비스 글꼴은 [그리운 2019년도 아영의 손글씨](https://www.griun.co.kr/fonts/ahyoungshandwritein2019)입니다.
폰트 파일은 변환·서브셋·수정 없이 사용합니다. 저작권과 사용 안내는 [고지 파일](public/licenses/NOTICE.txt)에 포함되어 있습니다.

© 2026 @dul2seo
