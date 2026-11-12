#!/usr/bin/env bash
# Grava o estado atual de .superpowers/ na branch processo/continuidade,
# sem tocar a pasta de trabalho, o índice nem a branch atual.
# Mantém o que a branch já tem fora de .superpowers/ (ambiente-claude/).
# Uso: bash scripts/guardar-processo.sh   (na raiz do projeto)
set -euo pipefail

ramo="refs/heads/processo/continuidade"
raiz="$(git rev-parse --show-toplevel)"
cd "$raiz"

[ -d .superpowers ] || { echo "Não há .superpowers/ nesta pasta." >&2; exit 1; }

indice="$(mktemp)"
rm -f "$indice"
trap 'rm -f "$indice"' EXIT
export GIT_INDEX_FILE="$indice"

pai=""
if git rev-parse --verify --quiet "$ramo" >/dev/null; then
  pai="$(git rev-parse "$ramo")"
  git read-tree "$pai"
  git rm -r --cached --quiet --ignore-unmatch .superpowers
fi

git add -f .superpowers
arvore="$(git write-tree)"

if [ -n "$pai" ] && [ "$arvore" = "$(git rev-parse "$pai^{tree}")" ]; then
  echo "Nada mudou em .superpowers/ desde o último registro."
  exit 0
fi

mensagem="chore(processo): área de processo em $(git rev-parse --short HEAD) ($(git rev-parse --abbrev-ref HEAD))"
if [ -n "$pai" ]; then
  novo="$(git commit-tree "$arvore" -p "$pai" -m "$mensagem")"
else
  novo="$(git commit-tree "$arvore" -m "$mensagem")"
fi
git update-ref "$ramo" "$novo"
echo "processo/continuidade -> $(git rev-parse --short "$novo")"
