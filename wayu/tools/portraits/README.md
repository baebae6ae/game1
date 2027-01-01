# 열두 나그네의 초상

공유 링크, 결과, 저장 그림에 크게 앉는 열두 사람의 그림을 만드는 도구. 블렌더(파이썬 모듈 `bpy`)로 한 번 그려 두고, 사이트에는 완성된 그림(`public/portrait/<번호>.webp`)만 올라간다. 거닐 때 쓰는 3D와는 상관이 없다.

- `base.py` 재료, 얼굴, 조명 · `body.py` 앉은 몸과 천으로 떨어뜨린 옷 · `head.py` 머리와 모자 · `props.py` 소품
- `who.py` 열두 사람과 빈자리의 그림자(12) · `paint.py` 먹선과 담채 · `export.py` 사이트용으로 줄이기

```
python -m venv venv && venv/bin/pip install bpy pillow numpy
DRAFT=1 venv/bin/python wayu/tools/portraits/who.py 4 out 900     # 한 사람에 1분쯤
venv/bin/python wayu/tools/portraits/export.py out 4
```

그다음 `tools/og-render.cjs`, `cards.py`, `previews.mjs`, `site.mjs`로 링크 미리보기와 목록 그림을 다시 뽑는다.
