#!/bin/sh
# Linux 静态服务管理：sh restart.sh [start|stop|restart|status]
set -eu

FP_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)
FP_SERVER="$FP_ROOT/scripts/serve.py"
FP_ACTION=${1:-restart}
FP_PORT=${FLOORPLAN_PORT:-8000}
FP_BIND=${FLOORPLAN_BIND:-0.0.0.0}
FP_PYTHON=${FLOORPLAN_PYTHON:-python3}
FP_SITE_ID=$(printf '%s' "$FP_ROOT" | cksum | awk '{print $1}')
FP_RUN_DIR=${FLOORPLAN_RUN_DIR:-${TMPDIR:-/tmp}/floorplan-3d-$(id -u)-$FP_SITE_ID}
FP_PID_FILE="$FP_RUN_DIR/server.pid"
FP_LOG_FILE="$FP_RUN_DIR/server.log"

fail() { printf '%s\n' "$*" >&2; exit 1; }

case "$FP_ACTION" in
    start|stop|restart|status) ;;
    *) fail "用法：sh restart.sh [start|stop|restart|status]（默认 restart）" ;;
esac
[ "$#" -le 1 ] || fail "仅接受一个操作参数；通过 FLOORPLAN_PORT / FLOORPLAN_BIND 设置端口和监听地址。"
case "$FP_PORT" in ''|*[!0-9]*) fail "FLOORPLAN_PORT 必须是 1 到 65535 之间的整数。" ;; esac
[ "$FP_PORT" -ge 1 ] && [ "$FP_PORT" -le 65535 ] || fail "端口必须在 1 到 65535 之间。"
command -v "$FP_PYTHON" >/dev/null 2>&1 || fail "未找到 Python 3：$FP_PYTHON"
[ -f "$FP_SERVER" ] || fail "缺少启动文件：$FP_SERVER"
umask 077
mkdir -p "$FP_RUN_DIR"

# 只操作 PID 文件指向、且命令行确实包含本项目绝对路径的进程。
# 旧 PID 被系统复用时，也不会误停其他服务。
running() {
    [ -f "$FP_PID_FILE" ] || return 1
    IFS= read -r FP_PID < "$FP_PID_FILE" || return 1
    case "$FP_PID" in ''|*[!0-9]*|0|1) return 1 ;; esac
    kill -0 "$FP_PID" 2>/dev/null || return 1
    FP_COMMAND=$(ps -p "$FP_PID" -o args= 2>/dev/null) || return 1
    case "$FP_COMMAND" in *"$FP_SERVER"*) return 0 ;; *) return 1 ;; esac
}

stop_service() {
    if ! running; then
        rm -f "$FP_PID_FILE"
        printf '%s\n' '服务未运行。'
        return
    fi
    printf '正在停止服务（PID %s）…\n' "$FP_PID"
    kill "$FP_PID"
    FP_ATTEMPT=0
    while running; do
        FP_ATTEMPT=$((FP_ATTEMPT + 1))
        [ "$FP_ATTEMPT" -le 100 ] || fail "服务在 10 秒内未退出，保留 PID 文件，请检查进程。"
        sleep 0.1
    done
    rm -f "$FP_PID_FILE"
    printf '%s\n' '服务已停止。'
}

start_service() {
    if running; then
        printf '服务已在运行（PID %s）。\n日志：%s\n' "$FP_PID" "$FP_LOG_FILE"
        return
    fi
    rm -f "$FP_PID_FILE"
    # 提前发现其他服务占用端口；不按端口批量结束进程。
    "$FP_PYTHON" - "$FP_BIND" "$FP_PORT" <<'PY' || fail "无法监听 ${FP_BIND}:${FP_PORT}。请先停止占用端口的旧服务，或设置 FLOORPLAN_PORT。"
import socket
import sys

with socket.socket() as probe:
    probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        probe.bind((sys.argv[1], int(sys.argv[2])))
    except OSError as error:
        print(error, file=sys.stderr)
        sys.exit(1)
PY
    printf '\n--- %s | start %s:%s ---\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$FP_BIND" "$FP_PORT" >> "$FP_LOG_FILE"
    nohup "$FP_PYTHON" -u "$FP_SERVER" --port "$FP_PORT" --bind "$FP_BIND" >> "$FP_LOG_FILE" 2>&1 < /dev/null &
    FP_NEW_PID=$!
    printf '%s\n' "$FP_NEW_PID" > "$FP_PID_FILE"
    # 检查真实 HTTP 响应后才报告启动成功，绕过服务器上的代理环境变量。
    if "$FP_PYTHON" - "$FP_NEW_PID" "$FP_BIND" "$FP_PORT" <<'PY'
import os
import sys
import time
import urllib.request

pid = int(sys.argv[1])
host = '127.0.0.1' if sys.argv[2] == '0.0.0.0' else sys.argv[2]
url = f'http://{host}:{int(sys.argv[3])}/'
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
deadline = time.monotonic() + 10
while time.monotonic() < deadline:
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        sys.exit(1)
    try:
        with opener.open(url, timeout=0.5) as response:
            if response.status == 200 and b'/js/bootstrap.js' in response.read():
                time.sleep(0.1)
                os.kill(pid, 0)
                sys.exit(0)
    except (OSError, urllib.error.URLError):
        pass
    time.sleep(0.1)
sys.exit(1)
PY
    then
        if running; then
            printf '服务已启动（PID %s），监听 %s:%s。\n日志：%s\n' "$FP_NEW_PID" "$FP_BIND" "$FP_PORT" "$FP_LOG_FILE"
            return
        fi
    fi
    stop_service
    tail -n 20 "$FP_LOG_FILE" >&2
    fail '启动失败，请查看以上日志。'
}

case "$FP_ACTION" in
    start) start_service ;;
    stop) stop_service ;;
    restart) stop_service; start_service ;;
    status)
        if running; then
            printf '服务正在运行（PID %s）。\n日志：%s\n' "$FP_PID" "$FP_LOG_FILE"
        else
            printf '服务未运行。\n日志：%s\n' "$FP_LOG_FILE"
            exit 1
        fi
        ;;
esac
