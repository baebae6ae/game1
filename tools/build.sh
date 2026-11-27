#!/usr/bin/env bash
# prototype/janyeong.html(원본)을 GitHub Pages용 루트 index.html로 감쌉니다.
set -euo pipefail
cd "$(dirname "$0")/.."
{
  printf '<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n'
  printf '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
  printf '<meta name="description" content="잔영 — 저승문이 열린 밤의 한양, 2.5D 픽셀 횡스크롤 액션 시안">\n'
  printf '<style>[hidden]{display:none!important}body{margin:0}</style>\n</head>\n<body>\n'
  printf '<!-- 자동 생성 파일: 수정은 prototype/janyeong.html 에서 하고 tools/build.sh 를 실행하세요. -->\n'
  cat prototype/janyeong.html
  printf '\n</body>\n</html>\n'
} > index.html
echo "built index.html"
