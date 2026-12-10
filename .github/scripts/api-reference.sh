# Constants and functions shared by .github/workflows/api-reference.yml and api-reference-build.yml.
#
# The issue's texts are also what the bot knows of it: the workflows read back the lines that start
# with `gen:api fails` and the items under `Not published until this is fixed:`. Their wording must
# not change without the code that reads them.

LIBRARY_REPOSITORY=software-mansion/react-native-screens
LIBRARY=https://github.com/$LIBRARY_REPOSITORY
DOCS_URL=https://docs.swmansion.com/react-native-screens-docs/docs/next
BRANCH=bot/api-reference
BOT='screens-docs-bot[bot]'
# The address GitHub links to the bot's account, with its user ID.
BOT_EMAIL='366025049+screens-docs-bot[bot]@users.noreply.github.com'
ISSUE_TITLE='The API reference is behind the library'
# Ends every issue the bot opens.
HELP="The API reference may be behind the library's main until what this issue names is published; the bot then closes it. Once the cause is fixed, run **api reference** by hand on main; merging a fix to the docs' generator or to the library starts a run by itself."
# Of the library commits after a pull request of the bot that does not merge.
LATER='the library changes after it are not published yet. They go out with the next library merge, or sooner if you run **api reference** by hand.'

# `generate` runs the library's code, so what later jobs take from it is checked with this.
is_sha() {
  [[ $1 =~ ^[0-9a-f]{40}$ ]]
}

# The library commits after `$1` that change what the reference is generated from (the `INPUTS` of
# scripts/library.mjs), oldest first. Only git reads the library: none of its code runs.
library_commits() {
  if [ ! -d "$RUNNER_TEMP/library" ]; then
    git clone --quiet --bare --filter=blob:none "$LIBRARY" "$RUNNER_TEMP/library"
  fi
  git -C "$RUNNER_TEMP/library" log --first-parent --reverse --format=%H "$1..main" -- \
    src tsdoc.json tsconfig.json package.json yarn.lock
}

# Commit `$2` of repository `$1` as the bot names it: its pull request with whoever merged it (no
# one for a bot), or the commit itself when it was pushed directly; `${entry%% @*}` is the link
# alone. A lookup that fails gives nothing, or no merger: on an error `gh` prints the error, not
# the value.
entry_in() {
  local number login
  number=$(gh api "repos/$1/commits/$2/pulls" \
    --jq "map(select(.merge_commit_sha == \"$2\")) | .[0].number // empty" 2> /dev/null) || return 0
  if [ -z "$number" ]; then
    echo "[${2:0:7}](https://github.com/$1/commit/$2)"
  elif [[ $number =~ ^[0-9]+$ ]]; then
    login=$(gh api "repos/$1/pulls/$number" --jq '.merged_by | select(.type == "User") | .login' 2> /dev/null) || login=
    [[ $login =~ ^[A-Za-z0-9-]+$ ]] || login=
    echo "[#$number](https://github.com/$1/pull/$number)${login:+ @$login}"
  fi
}

# A library commit as the bot names it.
entry_of() {
  entry_in "$LIBRARY_REPOSITORY" "$1"
}

# The library commits `$1` that text `$2`, if given, does not name yet, as list items, each after a
# line break; whatever is not a SHA is left out.
items_of() {
  local commit entry items=
  for commit in $1; do
    is_sha "$commit" || continue
    entry=$(entry_of "$commit")
    if [ -n "$entry" ] && ! grep -qF "${entry%% @*}" <<< "$2"; then
      items+=$'\n'"- $entry"
    fi
  done
  echo "$items"
}

# What issue text `$3` does not say yet of a pull request of the bot that does not merge: the library
# commit `$1` it brings in, as not published, or for a change of the generator alone (`$1` empty),
# the docs commit `$2` that changed it.
brought_in() {
  local items entry
  if [ -n "$1" ]; then
    items=$(items_of "$1" "$3")
    if [ -n "$items" ]; then
      echo "Not published until this is fixed:$items"
    fi
  elif [ -n "$2" ]; then
    entry=$(entry_in "$GITHUB_REPOSITORY" "$2")
    if [ -n "$entry" ] && ! grep -qF "${entry%% @*}" <<< "$3"; then
      echo "It brings in the generator change of $entry."
    fi
  fi
}

# The issue the bot keeps open, if any. The bot opens no other issues; the API lists pull requests
# as issues too.
open_issue() {
  gh api --method GET "repos/$GITHUB_REPOSITORY/issues" -f creator="$BOT" \
    --jq 'map(select(.pull_request | not)) | .[0].number // empty'
}

# The text of issue `$1`: its body and the bot's comments on it.
issue_text() {
  local text
  text=$(gh api "repos/$GITHUB_REPOSITORY/issues/$1" --jq .body) || return 1
  text+=$'\n'$(gh api --paginate "repos/$GITHUB_REPOSITORY/issues/$1/comments" \
    --jq ".[] | select(.user.login == \"$BOT\") | .body") || return 1
  echo "$text"
}

# The library commits issue `$1` lists as not published: its `gen:api fails …` lines and the items
# under `Not published until this is fixed:`. An issue edited on GitHub has CRLF line ends.
issue_list() {
  local text
  text=$(issue_text "$1") || return 1
  awk '{ sub(/\r$/, "") }
    /^gen:api fails/ { print }
    /^Not published until this is fixed:$/ { list = 1; next }
    list && /^- \[/ { print; next }
    { list = 0 }' <<< "$text"
}
