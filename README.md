# 잔영 (JANYEONG)

저승문이 열린 밤의 한양. 손도트 캐릭터가 3D 공간을 가르는 2.5D 횡스크롤 액션 게임입니다.

현재 플레이 가능: 타이틀 → 프롤로그 → 캐릭터 선택 → 제1장 「한양 거리」(5개 구역) → 결과. 기획·설정 문서는 `docs/`에 있습니다.

## 실행
```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/ 에 배포용 파일 생성
```

## 구조
| 폴더 | 내용 |
|---|---|
| `src/art/` | 캐릭터 렌더러(부위 실루엣 → 3단 음영 → 픽셀 변환), 스켈레톤, 캐릭터 디자인 |
| `src/world/` | 3D 무대(한옥 거리, 저승문), 이펙트, 후처리(블룸·틸트시프트) |
| `src/game/` | 전투·스킬·적 AI·카메라, 기술 데이터, HUD |
| `src/ui/` | 타이틀·프롤로그·캐릭터 선택·일시정지·결과 화면 |
| `docs/` | 기획(`PLAN.md`), 스토리·보스(`STORY.md`) |
| `prototype/archive/` | 이전 단일 HTML 시안 |

`preview.html`은 개발용 스프라이트 미리보기입니다(`npm run dev` 후 `/preview.html`).

## 배포 (GitHub Pages)
main 브랜치에 푸시하면 `.github/workflows/pages.yml`이 빌드해서 Pages에 배포합니다.
처음 한 번 저장소 **Settings → Pages → Source**를 **GitHub Actions**로 바꿔야 합니다.

## 조작
←→ 이동 · K/Space 점프 · J 공격 · ↑+J 띄우기 · 공중 ↓+J 내려찍기 · L/Shift 순간이동 · U 특수 · I 필살기 · 1/2/3 캐릭터 교체
