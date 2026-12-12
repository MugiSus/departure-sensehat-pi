#!/bin/bash
set -euo pipefail

display_unit="departure-sensehat@$1.service"
update_ref=$DEPARTURE_UPDATE_REF
candidate_ref=refs/departure-sensehat/candidate
pending="$STATE_DIRECTORY/pending"
rejected="$STATE_DIRECTORY/rejected"

if [[ "$update_ref" != refs/heads/* ]] || ! git check-ref-format "$update_ref"; then
  printf 'DEPARTURE_UPDATE_REF must name a full branch ref\n' >&2
  exit 1
fi

lock=$(git rev-parse --git-path departure-sensehat-update.lock)
exec 9>"$lock"
flock -n 9 || exit 0

checkout_is_clean() {
  local status
  status=$(git status --porcelain) && [[ -z "$status" ]]
}

restart_display() {
  local invocation
  sudo -n /usr/bin/systemctl restart "$display_unit" || return 1
  invocation=$(systemctl show "$display_unit" --property=InvocationID --value) || return 1
  [[ -n "$invocation" ]] || return 1

  for attempt in {1..24}; do
    if systemctl is-active --quiet "$display_unit" &&
      journalctl --boot --no-pager --quiet --output=cat --lines=1 --grep='^Sense HAT ready ' \
        "_SYSTEMD_INVOCATION_ID=$invocation" | grep -q '^Sense HAT ready '; then
      return 0
    fi
    sleep 0.5
  done
  return 1
}

complete_update() {
  local previous=$1 candidate=$2 current
  current=$(git rev-parse HEAD)
  if [[ "$current" == "$previous" ]]; then
    restart_display
    rm -- "$pending"
    return 0
  fi
  if [[ "$current" != "$candidate" ]]; then
    printf 'Checkout changed during an update. Review %s\n' "$pending" >&2
    return 1
  fi

  if [[ ! -f "$rejected" || "$(<"$rejected")" != "$candidate" ]] && restart_display; then
    rm -f -- "$rejected" "$pending"
    printf 'Updated display to %s\n' "$candidate"
    return 0
  fi

  printf 'Display failed to start on %s\n' "$candidate" >&2
  if ! checkout_is_clean || [[ "$(git rev-parse HEAD)" != "$candidate" ]]; then
    printf 'Checkout changed before rollback. Review %s\n' "$pending" >&2
    return 1
  fi

  printf '%s\n' "$candidate" > "$rejected.tmp"
  mv -f -- "$rejected.tmp" "$rejected"
  git reset --keep "$previous"
  restart_display
  rm -- "$pending"
  printf 'Restored display to %s\n' "$previous" >&2
  return 1
}

if ! checkout_is_clean; then
  printf 'Local changes are present in the display checkout\n' >&2
  exit 1
fi

# Resume a deployment interrupted after recording its two revisions.
if [[ -f "$pending" ]]; then
  read -r previous candidate < "$pending"
  complete_update "$previous" "$candidate"
  exit
fi

previous=$(git rev-parse HEAD)
GIT_TERMINAL_PROMPT=0 GIT_ASKPASS=/bin/false timeout 30s \
  git fetch --quiet --no-tags --no-write-fetch-head origin "+$update_ref:$candidate_ref"
candidate=$(git rev-parse "$candidate_ref^{commit}")
[[ "$candidate" != "$previous" ]] || exit 0
if [[ -f "$rejected" && "$(<"$rejected")" == "$candidate" ]]; then
  exit 0
fi
if ! git merge-base --is-ancestor "$previous" "$candidate"; then
  printf 'Cannot fast-forward from %s to %s\n' "$previous" "$candidate" >&2
  exit 1
fi
if ! checkout_is_clean || [[ "$(git rev-parse HEAD)" != "$previous" ]]; then
  printf 'Checkout changed during fetch\n' >&2
  exit 1
fi

printf '%s %s\n' "$previous" "$candidate" > "$pending.tmp"
mv -f -- "$pending.tmp" "$pending"
git merge --ff-only "$candidate"
complete_update "$previous" "$candidate"
