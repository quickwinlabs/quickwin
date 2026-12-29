// uxtheme.dll 绑定（仅需判断是否启用视觉样式；延迟加载，缺失时按经典样式处理）
import { bind } from '../ffi/bind.js'
import { RtlGetVersion } from './ntdll.js'
import { OSVERSIONINFO_148 } from './structs.js'

let active: boolean | undefined
let overlay: boolean | undefined

/** 当前进程是否启用视觉样式（经典主题 / 无 uxtheme.dll 时返回 false） */
export function isThemeActive(): boolean {
    if (active === undefined) {
        try {
            const themeActive = bind('uxtheme.dll', 'IsThemeActive', ' -> i32')
            const appThemed = bind('uxtheme.dll', 'IsAppThemed', ' -> i32')
            active = themeActive() !== 0 && appThemed() !== 0
        } catch {
            active = false
        }
    }
    return active
}

/** Windows 原生 ComboBox 是否不会把选择域文本随 CB_SETITEMHEIGHT 垂直居中：
 *  XP（5.x）内置 ComboBox 即使启用视觉样式也固定顶对齐；Vista+ 仅在未启用视觉样式时走经典绘制 */
export function needsComboTextOverlay(): boolean {
    if (overlay === undefined) {
        let major = 0
        try {
            const info = OSVERSIONINFO_148.encode({ dwOSVersionInfoSize: 148 })
            if (RtlGetVersion(info.ptr) === 0) major = OSVERSIONINFO_148.decode(info).dwMajorVersion
        } catch {
            major = 0
        }
        overlay = major < 6 || !isThemeActive()
    }
    return overlay
}
