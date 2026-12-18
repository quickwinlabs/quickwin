// Windows UTF-8 路径文件系统辅助：直接调 Win32 宽字符 API。
// 用 os 的窄字符 CRT（os.remove/mkdir/readdir 已移除）时中文路径会按 ANSI
// 解释而失败/乱码；这里统一走宽字符（W 结尾）Win32，JS 侧字符串由 FFI
// 绑定层自动转 UTF-16。
import { CreateDirectory, DeleteFile, FindClose, FindFirstFile, FindNextFile } from './windows/kernel32.js'
import { NULL } from './ffi/ctype.js'
import { WIN32_FIND_DATAW } from './windows/structs.js'

/** 枚举目录条目（含 "." ".."，与 POSIX readdir 行为一致）。
 *  @returns `{ names, err }`，`err === 0` 成功 */
export function readdir(dir: string): { names: string[]; err: number } {
    const pattern = dir.replace(/[\\/]+$/, '') + '\\*'
    const fd = WIN32_FIND_DATAW.alloc()
    let h: ReturnType<typeof FindFirstFile>
    try {
        h = FindFirstFile(pattern, fd.ptr)
    } catch {
        return { names: [], err: 1 }
    }
    if (h === -1) return { names: [], err: 1 } // INVALID_HANDLE_VALUE
    const names: string[] = []
    try {
        for (;;) {
            const info = WIN32_FIND_DATAW.decode(fd.ptr)
            names.push(info.cFileName)
            if (!FindNextFile(h, fd.ptr)) break
        }
    } finally {
        FindClose(h)
    }
    return { names, err: 0 }
}

/** 把 Win32 调用包进 try/catch：绑定层对非法参数会抛，统一转 false（不抛）。 */
function guard(fn: () => boolean): boolean {
    try {
        return fn()
    } catch {
        return false
    }
}

/** 删除文件（单文件/空目录）。@returns 是否成功（不存在/失败 → false） */
export function remove(path: string): boolean {
    return guard(() => DeleteFile(path) !== 0)
}

/** 创建目录（单层）。@returns 是否新建成功（已存在/失败 → false） */
export function mkdir(path: string): boolean {
    return guard(() => CreateDirectory(path, NULL) !== 0)
}
