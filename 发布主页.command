#!/bin/bash
# Finder opens .command files in Terminal when double-clicked.
set -euo pipefail
cd "$(dirname "$0")"
export PATH="$PWD/.pages-tools/bin:$PATH:/opt/homebrew/bin:/usr/local/bin"

repo=pifazuoren/pifazuoren.github.io
site=https://pifazuoren.github.io/
remote="https://github.com/$repo.git"
revision=$(git rev-parse HEAD)
printf '准备将以下本地提交发布到 %s\n' "$site"
git log -1 --format='%h %s' "$revision"

# Some Mac login shells inherit a loopback proxy after the proxy app has quit.
if ! curl -fsSI --max-time 5 https://github.com/ >/dev/null 2>&1; then
  if curl --noproxy '*' -fsSI --max-time 8 https://github.com/ >/dev/null 2>&1; then
    unset HTTP_PROXY HTTPS_PROXY ALL_PROXY http_proxy https_proxy all_proxy
  fi
fi

if ! command -v gh >/dev/null; then
  echo '首次使用，正在通过 Homebrew 安装 GitHub CLI…'
  HOMEBREW_NO_AUTO_UPDATE=1 brew install gh
fi
if ! gh auth status --hostname github.com >/dev/null 2>&1; then
  echo '请在浏览器中授权拥有此仓库的 GitHub 账号。'
  gh auth login --hostname github.com --web --git-protocol https --scopes workflow
fi

# Use this login for this repository operation, including on Macs with an expired Keychain login.
github_git() {
  git -c credential.helper= -c 'credential.helper=!gh auth git-credential' "$@"
}
ref="$revision:refs/heads/main"
github_git push --dry-run "$remote" "$ref"
current=$(github_git ls-remote --exit-code "$remote" refs/heads/main | cut -f1)

if ! mode=$(gh api "repos/$repo/pages" --jq '.build_type' 2>&1); then
  if [[ "$mode" == *'HTTP 404'* ]]; then mode=missing; else echo "$mode" >&2; exit 1; fi
fi
if [[ "$mode" != workflow && "$(gh api "repos/$repo" --jq '.permissions.admin')" != true ]]; then
  echo '首次配置 Pages 需要用这个仓库的管理员账号登录。' >&2
  exit 1
fi

if [[ "$current" != "$revision" ]]; then
  if ! message=$(github_git push "$remote" "$ref" 2>&1); then
    if [[ "$message" == *workflow*scope* ]]; then
      gh auth refresh --hostname github.com --scopes workflow
      github_git push "$remote" "$ref"
    else
      echo "$message" >&2
      exit 1
    fi
  fi
fi

# Start a fresh run after a source change, even if the push already queued a build.
event=push
previous=0
latest_run() {
  gh run list --repo "$repo" --workflow pages.yml --branch main --event "$event" --commit "$revision" \
    --limit 1 --json databaseId --jq '.[0].databaseId // 0'
}
if [[ "$mode" != workflow || "$current" == "$revision" ]]; then
  if [[ "$mode" != workflow ]]; then
    method=PUT
    if [[ "$mode" == missing ]]; then method=POST; fi
    gh api --silent --method "$method" "repos/$repo/pages" -f build_type=workflow
  fi
  event=workflow_dispatch
  previous=$(latest_run 2>/dev/null) || previous=0
  # GitHub may still be registering the workflow immediately after its first push.
  for ((attempt=1; ; attempt++)); do
    if result=$(gh workflow run pages.yml --repo "$repo" --ref main 2>&1); then break; fi
    if [[ "$result" != *404* || "$attempt" -ge 8 ]]; then echo "$result" >&2; exit 1; fi
    sleep 2
  done
fi

echo 'GitHub 正在构建主页…'
for ((attempt=0; attempt<30; attempt++)); do
  run=$(latest_run 2>/dev/null) || run=0
  if [[ "$run" =~ ^[1-9][0-9]*$ && "$run" != "$previous" ]]; then
    echo "发布记录：https://github.com/$repo/actions/runs/$run"
    gh run watch "$run" --repo "$repo" --exit-status
    echo "主页已发布：$site"
    open "$site"
    exit 0
  fi
  sleep 3
done
echo "GitHub 尚未返回本次构建。可在 https://github.com/$repo/actions/workflows/pages.yml 查看进度。" >&2
exit 1
