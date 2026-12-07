#!/usr/bin/env bash
# agents.sh — gestiona worktrees de git, uno por rol de agente.
# Agnóstico al stack: asigna rama, carpeta y variables de recursos; no instala nada por sí mismo.
#
# Uso:
#   scripts/agents.sh up <rol> [<rol>...]    crea worktree y rama agent/<rol> por cada rol
#   scripts/agents.sh list                   lista los worktrees
#   scripts/agents.sh down [--force] [rol..] elimina worktrees (sin roles: todos). No borra las ramas.
#
# Variables opcionales:
#   BASE_BRANCH   rama desde la que se crean los worktrees (por defecto, la rama actual)
#   PORT_BASE     puerto base (por defecto 3000); cada rol recibe PORT_BASE + indice*100
#
# Mecanismos de extensión (opcionales, los define el kickoff según el stack):
#   .agent-copy                      rutas (una por línea) a copiar al worktree, p. ej. .env
#   scripts/worktree-post-setup.sh   se ejecuta dentro de cada worktree nuevo (instalar dependencias, etc.)

set -euo pipefail

die() { echo "error: $*" >&2; exit 1; }

command -v git >/dev/null 2>&1 || die "git no está instalado"

cmd="${1:-help}"
shift || true

# Raíz del repo principal (funciona aunque se ejecute desde un worktree)
common_dir="$(git rev-parse --git-common-dir 2>/dev/null)" || die "no estás dentro de un repositorio git"
main_root="$(cd "$common_dir/.." && pwd)"
repo_name="$(basename "$main_root")"
wt_root="$(dirname "$main_root")/${repo_name}-worktrees"
port_base="${PORT_BASE:-3000}"

base_branch() {
  if [ -n "${BASE_BRANCH:-}" ]; then echo "$BASE_BRANCH"; return; fi
  git -C "$main_root" symbolic-ref --short HEAD 2>/dev/null || die "no se pudo detectar la rama base; define BASE_BRANCH"
}

ensure_exclude() {
  local ex="$common_dir/info/exclude"
  mkdir -p "$(dirname "$ex")"
  touch "$ex"
  grep -qxF ".agent.env" "$ex" || echo ".agent.env" >> "$ex"
}

up_one() {
  local role="$1" base path branch index
  [[ "$role" =~ ^[a-z0-9][a-z0-9-]*$ ]] || die "rol inválido '$role' (usa minúsculas, números y guiones)"
  base="$(base_branch)"
  git -C "$main_root" rev-parse --verify --quiet "$base^{commit}" >/dev/null \
    || die "la rama '$base' no tiene commits; haz un commit inicial antes de crear worktrees"
  path="$wt_root/$role"
  branch="agent/$role"

  if [ -e "$path" ]; then
    echo "• $role: ya existe en $path (se omite)"
    return
  fi

  mkdir -p "$wt_root"
  index=$(( $(find "$wt_root" -mindepth 1 -maxdepth 1 -type d | wc -l) + 1 ))

  if git -C "$main_root" show-ref --verify --quiet "refs/heads/$branch"; then
    git -C "$main_root" worktree add "$path" "$branch" >/dev/null
  else
    git -C "$main_root" worktree add -b "$branch" "$path" "$base" >/dev/null
  fi

  cat > "$path/.agent.env" <<EOF
# Generado por scripts/agents.sh. No se versiona.
# Úsalo si tu stack necesita puertos o bases de datos separadas por agente.
AGENT_ROLE=$role
AGENT_INDEX=$index
AGENT_PORT=$(( port_base + index * 100 ))
AGENT_DB_SUFFIX=_$role
AGENT_CACHE_DB=$index
EOF

  # Copia archivos locales no versionados (p. ej. .env) listados en .agent-copy
  if [ -f "$main_root/.agent-copy" ]; then
    while IFS= read -r f || [ -n "$f" ]; do
      case "$f" in ''|\#*) continue ;; esac
      if [ -e "$main_root/$f" ]; then
        mkdir -p "$path/$(dirname "$f")"
        cp -R "$main_root/$f" "$path/$f"
      else
        echo "  aviso: '$f' (en .agent-copy) no existe en el repo principal"
      fi
    done < "$main_root/.agent-copy"
  fi

  # Gancho opcional por stack
  if [ -f "$path/scripts/worktree-post-setup.sh" ]; then
    (cd "$path" && bash scripts/worktree-post-setup.sh) || echo "  aviso: falló worktree-post-setup.sh en $role"
  fi

  echo "• $role: rama $branch en $path (puerto $(( port_base + index * 100 )))"
}

case "$cmd" in
  up)
    [ "$#" -ge 1 ] || die "indica al menos un rol. Ej: scripts/agents.sh up frontend backend"
    ensure_exclude
    for r in "$@"; do up_one "$r"; done
    echo
    echo "Lanza cada agente en su carpeta, por ejemplo:"
    for r in "$@"; do echo "  cd $wt_root/$r && claude"; done
    ;;
  list)
    git -C "$main_root" worktree list
    ;;
  down)
    force=""
    if [ "${1:-}" = "--force" ]; then force="--force"; shift; fi
    if [ "$#" -ge 1 ]; then roles=("$@"); else
      roles=()
      if [ -d "$wt_root" ]; then
        while IFS= read -r d; do roles+=("$(basename "$d")"); done < <(find "$wt_root" -mindepth 1 -maxdepth 1 -type d)
      fi
    fi
    [ "${#roles[@]}" -ge 1 ] || { echo "No hay worktrees que eliminar."; exit 0; }
    for r in "${roles[@]}"; do
      if git -C "$main_root" worktree remove $force "$wt_root/$r" 2>/dev/null; then
        echo "• $r: worktree eliminado (la rama agent/$r se conserva)"
      else
        echo "• $r: no se pudo eliminar (¿cambios sin commit? usa --force si estás seguro)"
      fi
    done
    rmdir "$wt_root" 2>/dev/null || true
    ;;
  *)
    sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'
    ;;
esac
