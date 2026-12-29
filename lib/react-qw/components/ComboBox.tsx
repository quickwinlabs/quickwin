import { forwardRef, useRef, useEffect, useState } from 'react'
import * as gui from 'gui'
import { WCHAR } from '../../ffi/bind.js'
import { NULL, type Ptr } from '../../ffi/ctype.js'
import {
  GetWindowRect, GetClientRect, GetFocus, GetSysColor, GetSysColorBrush,
  GetSystemMetrics, IsWindowEnabled, GetDC, ReleaseDC, DrawText, FillRect, DrawFocusRect,
} from '../../windows/user32.js'
import { SelectObject, SetBkMode, SetTextColor } from '../../windows/gdi32.js'
import { RECT } from '../../windows/structs.js'
import { needsComboTextOverlay } from '../../windows/uxtheme.js'
import { getScaleFactor } from '../../dpi.js'
import type { WStyle } from '../jsx.d.ts'
import {
  CbnCode, ComboBoxMsg, ComboBoxStyle, DrawTextFlag, SysColor, SysMetrics,
  WindowStyle, WmMsg,
} from '../../../constants'

export interface ComboBoxProps {
  items: string[]
  selectedIndex?: number
  defaultSelectedIndex?: number
  onChange?: (index: number) => void
  style?: WStyle
  disabled?: boolean
}

export const ComboBox = forwardRef<gui.HWND, ComboBoxProps>(
  ({ items, selectedIndex: controlledIndex, defaultSelectedIndex = -1,
     onChange, style }, ref) => {
    const [internalIndex, setInternalIndex] = useState(defaultSelectedIndex)
    const isControlled = controlledIndex !== undefined
    const sel = isControlled ? controlledIndex : internalIndex
    const cbRef = useRef<gui.HWND>(null)
    const applyingHeightRef = useRef(false)

    const cbWs = WindowStyle.VISIBLE | WindowStyle.BORDER
      | ComboBoxStyle.DROPDOWNLIST | ComboBoxStyle.HASSTRINGS
    // COMBOBOX 的布局高度同时是下拉列表容量（closed 高度另由 CB_SETITEMHEIGHT 控制），
    // 给足固定空间（约 8~10 项），避免沿用默认 30 时下拉只弹出几像素；外层 STATIC 裁掉多余窗口区。
    const dropdownH = Math.max(200, typeof style?.height === 'number' ? style.height : 0)

    // Windows 的折叠高度跟字体走（XP 20px / Win7 25px），与布局给的高度无关；
    // 用 CB_SETITEMHEIGHT(-1) 把选择域拉到 style.height 对应的目标高度。
    // 任何 SetWindowPos 改尺寸都会把选择域重置回默认高度，故 WM_SIZE 后需重施。
    const syncHeight = (h: gui.HWND) => {
      if (applyingHeightRef.current) return
      const logicalH = typeof style?.height === 'number' ? style.height : 30
      const targetH = Math.round(logicalH * getScaleFactor())
      if (targetH <= 0) return
      const rcBuf = RECT.alloc()
      if (!GetWindowRect(h, rcBuf.ptr)) return
      const rc = RECT.decode(rcBuf)
      const delta = targetH - (rc.bottom - rc.top)
      if (delta === 0) return
      const curItemH = gui.SendMessage(h, ComboBoxMsg.GETITEMHEIGHT, -1, 0)
      if (curItemH < 0) return
      applyingHeightRef.current = true
      try {
        gui.SendMessage(h, ComboBoxMsg.SETITEMHEIGHT, -1, curItemH + delta)
      } finally {
        applyingHeightRef.current = false
      }
    }

    useEffect(() => {
      const h = cbRef.current
      if (!h) return
      gui.SendMessage(h, ComboBoxMsg.RESETCONTENT, 0, 0)
      for (const item of items) {
        const w = WCHAR.encode(item)
        gui.SendMessage(h, ComboBoxMsg.ADDSTRING, 0, w.ptr)
      }
      if (sel >= 0 && sel < items.length)
        gui.SendMessage(h, ComboBoxMsg.SETCURSEL, sel, 0)
      syncHeight(h)
    }, [items])

    useEffect(() => {
      const h = cbRef.current
      if (h) syncHeight(h)
    }, [style?.height])

    useEffect(() => {
      const h = cbRef.current
      if (h) gui.SendMessage(h, ComboBoxMsg.SETCURSEL, sel, 0)
    }, [sel])

    // 经典主题下 Win32 ComboBox 把选择文本固定画在顶部（不随 CB_SETITEMHEIGHT 居中），
    // 拉高选择域后需在原生绘制之后补画一层居中文本（视觉样式启用时原生已居中，不干预）。
    const drawClassicSelection = (h: gui.HWND, hdc: Ptr<'HDC'>) => {
      const index = gui.SendMessage(h, ComboBoxMsg.GETCURSEL, 0, 0)
      if (index < 0) return
      const out = WCHAR.alloc(1024)
      if (gui.SendMessage(h, ComboBoxMsg.GETLBTEXT, index, out.ptr) < 0) return
      const text = WCHAR.decode(out)
      const rcBuf = RECT.alloc()
      if (!GetClientRect(h, rcBuf.ptr)) return
      const rc = RECT.decode(rcBuf)
      const s = getScaleFactor()
      const pad = Math.round(4 * s)
      const fieldRight = rc.right - (GetSystemMetrics(SysMetrics.CXSCROLL) + pad)
      if (fieldRight <= pad) return
      const focused = GetFocus() === h
      const disabled = !IsWindowEnabled(h)
      FillRect(hdc,
        { left: 1, top: 1, right: fieldRight, bottom: rc.bottom - 1 },
        GetSysColorBrush(disabled ? SysColor.BTNFACE : SysColor.WINDOW))
      if (focused && !disabled) {
        const focusInset = Math.max(1, Math.round(3 * s))
        FillRect(hdc,
          { left: pad, top: pad, right: fieldRight, bottom: rc.bottom - pad },
          GetSysColorBrush(SysColor.HIGHLIGHT))
        DrawFocusRect(hdc, {
          left: focusInset, top: focusInset,
          right: fieldRight + 1, bottom: rc.bottom - focusInset,
        })
      }
      const font = gui.SendMessage(h, WmMsg.GETFONT, 0, 0) as Ptr<'HGDIOBJ'>
      const oldFont = font ? SelectObject(hdc, font) : NULL
      SetBkMode(hdc, 1) // TRANSPARENT
      SetTextColor(hdc, GetSysColor(
        disabled ? SysColor.GRAYTEXT : (focused ? SysColor.HIGHLIGHTTEXT : SysColor.WINDOWTEXT)))
      const tr = RECT.encode({ left: pad, top: 0, right: fieldRight, bottom: rc.bottom })
      DrawText(hdc, text, -1, tr.ptr,
        DrawTextFlag.LEFT | DrawTextFlag.VCENTER | DrawTextFlag.SINGLELINE
        | DrawTextFlag.NOPREFIX | DrawTextFlag.END_ELLIPSIS)
      if (font) SelectObject(hdc, oldFont)
    }

    return (
      <w type="STATIC"
        ws={WindowStyle.VISIBLE | WindowStyle.CLIPCHILDREN}
        style={{ ...style, flexDirection: 'column', alignItems: 'stretch' }}
        ref={ref}
        onEvent={(e) => {
          if (e.msg !== WmMsg.COMMAND) return
          const code = (e.wParam >> 16) & 0xFFFF
          if (code === CbnCode.SELCHANGE) {
            const h = cbRef.current
            if (!h) return
            const newSel = gui.SendMessage(h, ComboBoxMsg.GETCURSEL, 0, 0)
            if (newSel !== sel && newSel >= 0) {
              if (!isControlled) setInternalIndex(newSel)
              onChange?.(newSel)
            }
          }
        }}
      >
        <w type="COMBOBOX" ws={cbWs}
          style={{flexGrow:1, height: dropdownH}}
          ref={(h: gui.HWND) => { cbRef.current = h }}
          onEvent={(e) => {
            if (e.msg === WmMsg.SIZE) {
              syncHeight(e.hwnd)
            } else if (e.msg === WmMsg.PAINT) {
              if (!needsComboTextOverlay()) return
              const hdc = GetDC(e.hwnd)
              if (!hdc) return
              try {
                drawClassicSelection(e.hwnd, hdc)
              } finally {
                ReleaseDC(e.hwnd, hdc)
              }
            } else if (e.msg === WmMsg.PRINT || e.msg === WmMsg.PRINTCLIENT) {
              if (!needsComboTextOverlay() || !e.wParam) return
              drawClassicSelection(e.hwnd, e.wParam as Ptr<'HDC'>)
            }
          }}
        />
      </w>
    )
  }
)
