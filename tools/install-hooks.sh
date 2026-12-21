#!/bin/sh
# Installs the pre-push hook: node tools/check.js must pass before anything is pushed.
cd "$(dirname "$0")/.." || exit 1
cat > .git/hooks/pre-push <<'HOOK'
#!/bin/sh
echo "pre-push: running engine checks (tools/check.js)"
node tools/check.js || { echo "pre-push: checks FAILED — push blocked"; exit 1; }
HOOK
chmod +x .git/hooks/pre-push && echo "pre-push hook installed"
