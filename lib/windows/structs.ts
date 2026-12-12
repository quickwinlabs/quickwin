import { struct } from '../ffi/struct.js'
import type { C_Struct, C_Union } from '../ffi/ctype.js'

// 全仓库 Win32 结构的集中定义点（CType IR，按本机架构 MSVC 对齐；这批全为定长标量/字符串，
// ia32/x64 同布局）。形参位方向约定见 lib/windows/user32.ts 头注释：
//   纯入参位注册 encoder（DeepPartial 对象直传，缺省字段跳过），出参/双向位不注册
//   （位只收 def 分配的 .ptr，读回走 decode —— 对象 encode 进调用方拿不到的临时 buffer 会丢结果）。
// 每个结构拆两行（本库是 lib，DECL 全部导出）：
//   X_DECL = 平铺字段表 + '#' 指令键（对象字面量，satisfies C_Struct 编译期验 kind/token）；
//   X      = /* @__PURE__ */ struct(name, X_DECL) —— PURE 标记 esbuild 据此摇掉 bundle
//            未引用的布局；集中到一个文件后没这个标记会把全部结构拖进每个 bundle。
// 嵌套一律引用 X_DECL（标识符引用可整链摇树；成员读 X.__struct 是可观察副作用，会拖住
// 整个 X —— 嵌套方与被嵌套方从此死绑，摇不掉）。DECL 是纯数据、构造时拷贝，无闭包捕获。

/** 矩形（16B）：GetClientRect/GetWindowRect 出参、InvalidateRect/FillRect 入参 */
export const RECT_DECL = {
    '#': 'struct',
    left: 'i32',
    top: 'i32',
    right: 'i32',
    bottom: 'i32',
} satisfies C_Struct

export const RECT = /* @__PURE__ */ struct('RECT', RECT_DECL)

/** 点（8B）：GetCursorPos 出参、ScreenToClient/ClientToScreen 就地更新 */
export const POINT_DECL = {
    '#': 'struct',
    x: 'i32',
    y: 'i32',
} satisfies C_Struct

export const POINT = /* @__PURE__ */ struct('POINT', POINT_DECL)

/** 尺寸（8B，双架构同布局）：Button BM_GETIDEALSIZE 等出参槽（cx/cy 像素） */
export const SIZE_DECL = {
    '#': 'struct',
    cx: 'i32',
    cy: 'i32',
} satisfies C_Struct

export const SIZE = /* @__PURE__ */ struct('SIZE', SIZE_DECL)

/** GUID（16B，双架构同布局：Data1 u32 + Data2/Data3 u16×2 + Data4 u8[8]，无填充）。
 *  同一布局按语义给三个品牌实例：<GUID>ptr 通用 GUID 出参（CoCreateGuid）、
 *  <CLSID>ptr 类标识、<IID>ptr 接口标识——CLSID/IID 互不收，拦
 *  CoCreateInstance(clsid, iid, …) 两个 REF* 参数互换。字符串形（constants.ts 的
 *  Guid enum，值由 gen_const.c 从 SDK 头生成）转缓冲见 lib/com.ts 的 toCLSID / toIID */
export const GUID_DECL = {
    '#': 'struct',
    Data1: 'u32',
    Data2: 'u16',
    Data3: 'u16',
    Data4: 'u8[8]',
} satisfies C_Struct

export const GUID = /* @__PURE__ */ struct('GUID', GUID_DECL)
export const CLSID = /* @__PURE__ */ struct('CLSID', GUID_DECL)
export const IID = /* @__PURE__ */ struct('IID', GUID_DECL)

/** 混合函数（4B，双架构同布局）：AlphaBlend 末参**按值**传（bind 的按值位
 *  `<BLENDFUNCTION>`，非 `<BLENDFUNCTION>ptr`）——4B POD 聚合体在 x64 走位置寄存器、
 *  ia32 压 4 字节，字段序须与 windows.h 逐字节一致。BlendOp 仅 AC_SRC_OVER(0)、
 *  BlendFlags 恒 0（MSDN）；AC_SRC_ALPHA(1) 是 AlphaFormat 的值（源带 premultiplied
 *  alpha 通道时置位）。纯入参位注册 encoder（对象直传，缺省字段跳过的零值合法）。 */
export const BLENDFUNCTION_DECL = {
    '#': 'struct',
    BlendOp: 'u8',
    BlendFlags: 'u8',
    SourceConstantAlpha: 'u8',
    AlphaFormat: 'u8',
} satisfies C_Struct

export const BLENDFUNCTION = /* @__PURE__ */ struct('BLENDFUNCTION', BLENDFUNCTION_DECL)

/** 滚动参数（28B）：cbSize 必须 = SCROLLINFO.size（结构自描述是 Win32 要求，缺省跳过帮不了）；
 *  fMask = SIF_* 决定 Set 写哪些项 / Get 读哪些项 */
export const SCROLLINFO_DECL = {
    '#': 'struct',
    cbSize: 'u32',
    fMask: 'u32',
    nMin: 'i32',
    nMax: 'i32',
    nPage: 'u32',
    nPos: 'i32',
    nTrackPos: 'i32',
} satisfies C_Struct

export const SCROLLINFO = /* @__PURE__ */ struct('SCROLLINFO', SCROLLINFO_DECL)

/** LOGFONTW（92B）：lfFaceName 走字符串糖（u16[32]@utf-16le）直读写 string；
 *  精度/质量类字段缺省跳过 = 保持 0（FW_DONTCARE/ANSI_CHARSET 等合法零值语义） */
export const LOGFONTW_DECL = {
    '#': 'struct',
    lfHeight: 'i32',
    lfWidth: 'i32',
    lfEscapement: 'i32',
    lfOrientation: 'i32',
    lfWeight: 'i32',
    lfItalic: 'u8',
    lfUnderline: 'u8',
    lfStrikeOut: 'u8',
    lfCharSet: 'u8',
    lfOutPrecision: 'u8',
    lfClipPrecision: 'u8',
    lfQuality: 'u8',
    lfPitchAndFamily: 'u8',
    lfFaceName: 'u16[32]@utf-16le',
} satisfies C_Struct

export const LOGFONTW = /* @__PURE__ */ struct('LOGFONTW', LOGFONTW_DECL)

/** 非客户区度量（504B，x64/ia32 同布局）：内嵌 4 个 LOGFONTW + iPaddedBorderWidth（Vista+）；
 *  SystemParametersInfo(SPI_GETNONCLIENTMETRICS) 的出参结构 */
export const NONCLIENTMETRICSW_DECL = {
    '#': 'struct',
    cbSize: 'u32',
    iBorderWidth: 'i32',
    iScrollWidth: 'i32',
    iScrollHeight: 'i32',
    iCaptionWidth: 'i32',
    iCaptionHeight: 'i32',
    lfCaptionFont: LOGFONTW_DECL,
    iSmCaptionWidth: 'i32',
    iSmCaptionHeight: 'i32',
    lfSmCaptionFont: LOGFONTW_DECL,
    iMenuWidth: 'i32',
    iMenuHeight: 'i32',
    lfMenuFont: LOGFONTW_DECL,
    lfStatusFont: LOGFONTW_DECL,
    lfMessageFont: LOGFONTW_DECL,
    iPaddedBorderWidth: 'i32',
} satisfies C_Struct

export const NONCLIENTMETRICSW = /* @__PURE__ */ struct('NONCLIENTMETRICSW', NONCLIENTMETRICSW_DECL)

/** TEXTMETRICW（60B = 11 LONG + 4 WCHAR + 5 BYTE 尾部补齐，双架构同布局）：GetTextMetrics 的出参 */
export const TEXTMETRICW_DECL = {
    '#': 'struct',
    tmHeight: 'i32',
    tmAscent: 'i32',
    tmDescent: 'i32',
    tmInternalLeading: 'i32',
    tmExternalLeading: 'i32',
    tmAveCharWidth: 'i32',
    tmMaxCharWidth: 'i32',
    tmWeight: 'i32',
    tmOverhang: 'i32',
    tmDigitizedAspectX: 'i32',
    tmDigitizedAspectY: 'i32',
    tmFirstChar: 'u16',
    tmLastChar: 'u16',
    tmDefaultChar: 'u16',
    tmBreakChar: 'u16',
    tmItalic: 'u8',
    tmUnderlined: 'u8',
    tmStruckOut: 'u8',
    tmPitchAndFamily: 'u8',
    tmCharSet: 'u8',
} satisfies C_Struct

export const TEXTMETRICW = /* @__PURE__ */ struct('TEXTMETRICW', TEXTMETRICW_DECL)

/** WIN32_FIND_DATAW（592B 双架构同布局 = 8 头字段 44B + WCHAR[260] + WCHAR[14]，
 *  mingw wingdi.h 的 cAlternateFileName 为 WCHAR[14] 非 MSDN 的 CHAR[14]）：
 *  FindFirstFile/FindNextFile 的出参结构。FILETIME 是 align 4 的 8B 时间，以 u64 + pack 4 忠实布局
 *  （u64 自然 align 8 须 pack 压到 4）；时间值为 1601 起的 100ns 单元（bigint） */
export const WIN32_FIND_DATAW_DECL = {
    '#': 'struct',
    '#pack': 4,
    dwFileAttributes: 'u32',
    ftCreationTime: 'u64',
    ftLastAccessTime: 'u64',
    ftLastWriteTime: 'u64',
    nFileSizeHigh: 'u32',
    nFileSizeLow: 'u32',
    dwReserved0: 'u32',
    dwReserved1: 'u32',
    cFileName: 'u16[260]@utf-16le',
    cAlternateFileName: 'u16[14]@utf-16le',
} satisfies C_Struct

export const WIN32_FIND_DATAW = /* @__PURE__ */ struct('WIN32_FIND_DATAW', WIN32_FIND_DATAW_DECL)

/** DOC_INFO_1W（3 指针随位宽：x64 24B / ia32 12B）：StartDocPrinter 的入参。<WCHAR>ptr 字段
 *  收带品牌的 .ptr 或 NULL，字符串缓冲自行分配并保持引用 */
export const DOC_INFO_1W_DECL = {
    '#': 'struct',
    pDocName: '<WCHAR>ptr',
    pOutputFile: '<WCHAR>ptr',
    pDatatype: '<WCHAR>ptr',
} satisfies C_Struct

export const DOC_INFO_1W = /* @__PURE__ */ struct('DOC_INFO_1W', DOC_INFO_1W_DECL)

/** DOCINFOW（x64 40B / ia32 20B，mingw sizeof 实测）：StartDoc 的入参，<WCHAR>ptr 字段
 *  收带品牌的 .ptr 或 NULL，缓冲须持到 EndDoc 返回。fwType 是 DWORD
 *  （wingdi.h）——别按 WORD 收：尾部 padding 让两种宽度 sizeof 相同，尺寸断言判不出来 */
export const DOCINFOW_DECL = {
    '#': 'struct',
    cbSize: 'u32',
    lpszDocName: '<WCHAR>ptr',
    lpszOutput: '<WCHAR>ptr',
    lpszDatatype: '<WCHAR>ptr',
    fwType: 'u32',
} satisfies C_Struct

export const DOCINFOW = /* @__PURE__ */ struct('DOCINFOW', DOCINFOW_DECL)

/** PRINTER_INFO_2W（13 指针 + 8 DWORD：x64 136B / ia32 84B，双架构已由 test_ffi raw 实测）：
 *  EnumPrinters(Level=2) 出参数组元素。指针字段 decode 出地址 number，字符串须
 *  逐字宽读跟进；数组 = 单缓冲读回（structArray().decode(buf, count)：元素间无空洞，
 *  但缓冲尾部含字符串区 → byteLength 非整数倍，须显式 count）。纯出参不注册 encoder */
export const PRINTER_INFO_2W_DECL = {
    '#': 'struct',
    pServerName: '<>ptr',
    pPrinterName: '<>ptr',
    pShareName: '<>ptr',
    pPortName: '<>ptr',
    pDriverName: '<>ptr',
    pComment: '<>ptr',
    pLocation: '<>ptr',
    pDevMode: '<>ptr',
    pSepFile: '<>ptr',
    pPrintProcessor: '<>ptr',
    pDatatype: '<>ptr',
    pParameters: '<>ptr',
    pSecurityDescriptor: '<>ptr',
    Attributes: 'u32',
    Priority: 'u32',
    DefaultPriority: 'u32',
    StartTime: 'u32',
    UntilTime: 'u32',
    Status: 'u32',
    cJobs: 'u32',
    AveragePPM: 'u32',
} satisfies C_Struct

export const PRINTER_INFO_2W = /* @__PURE__ */ struct('PRINTER_INFO_2W', PRINTER_INFO_2W_DECL)

/** 进程启动信息（CreateProcessW 纯入参位）：指针字段随进程位宽（x86 68B / x64 104B，struct 按 os.arch 推，
 *  os.arch 是编译期进程指针宽度，WOW64 下 32 位进程得 ia32 布局）。cb 必须 = STARTUPINFOW.size
 *  （结构自描述是 Win32 要求）；dwFlags 含 STARTF_USESTDHANDLES(0x100) 时才读 hStd* */
export const STARTUPINFOW_DECL = {
    '#': 'struct',
    cb: 'u32',
    lpReserved: '<>ptr',
    lpDesktop: '<>ptr',
    lpTitle: '<>ptr',
    dwX: 'u32',
    dwY: 'u32',
    dwXSize: 'u32',
    dwYSize: 'u32',
    dwXCountChars: 'u32',
    dwYCountChars: 'u32',
    dwFillAttribute: 'u32',
    dwFlags: 'u32',
    wShowWindow: 'u16@ShowWindowCmd',
    cbReserved2: 'u16',
    lpReserved2: '<>ptr',
    hStdInput: '<HFILE>ptr',
    hStdOutput: '<HFILE>ptr',
    hStdError: '<HFILE>ptr',
} satisfies C_Struct

export const STARTUPINFOW = /* @__PURE__ */ struct('STARTUPINFOW', STARTUPINFOW_DECL)

/** 新进程信息（CreateProcessW 出参位：x86 16B / x64 24B）：hProcess/hThread 用完要 CloseHandle。
 *  字段标 '!'：CreatePipe/CreateProcess 成功路径下句柄必非零 —— decode 直出 Ptr 免收窄，
 *  且对 0 当场 throw：忘判 CreateProcess 成功就 decode 时在 decode 处拦下（下游 '! 消费位'
 *  的 callPacked 检查为第二层兜底）。 */
export const PROCESS_INFORMATION_DECL = {
    '#': 'struct',
    hProcess: '<HPROCESS>ptr!',
    hThread: '<HTHREAD>ptr!',
    dwProcessId: 'u32',
    dwThreadId: 'u32',
} satisfies C_Struct

export const PROCESS_INFORMATION = /* @__PURE__ */ struct('PROCESS_INFORMATION', PROCESS_INFORMATION_DECL)

/** 位图信息头（40B）：GetDIBits/SetDIBitsToDevice 的 BITMAPINFO 头部（32bpp BI_RGB 无颜色表，
 *  头部即全部）；biHeight 负 = 自顶向下；写 BMP 文件时也是文件内的信息头 */
export const BITMAPINFOHEADER_DECL = {
    '#': 'struct',
    biSize: 'u32',
    biWidth: 'i32',
    biHeight: 'i32',
    biPlanes: 'u16',
    biBitCount: 'u16',
    biCompression: 'u32',
    biSizeImage: 'u32',
    biXPelsPerMeter: 'i32',
    biYPelsPerMeter: 'i32',
    biClrUsed: 'u32',
    biClrImportant: 'u32',
} satisfies C_Struct

export const BITMAPINFOHEADER = /* @__PURE__ */ struct('BITMAPINFOHEADER', BITMAPINFOHEADER_DECL)

/** BMP 文件头（14B，pack 2：文件格式按 2 字节紧凑排布，不是 Win32 调用的结构）：
 *  bfType = 0x4d42（'BM'），bfOffBits = 14 + 40（文件头 + 信息头，无颜色表） */
export const BITMAPFILEHEADER_DECL = {
    '#': 'struct',
    '#pack': 2,
    bfType: 'u16',
    bfSize: 'u32',
    bfReserved1: 'u16',
    bfReserved2: 'u16',
    bfOffBits: 'u32',
} satisfies C_Struct

export const BITMAPFILEHEADER = /* @__PURE__ */ struct('BITMAPFILEHEADER', BITMAPFILEHEADER_DECL)

// ── 通用对话框（跨组件/示例共享）───────────────────────────────────────

/** OPENFILENAMEW（GetOpenFileNameW）。Win2000+ 定义含尾部 pvReserved/dwReserved/FlagsEx
 *  （即 XP 系统上的真实 sizeof=152/88） */
export const OPENFILENAMEW_DECL = {
    '#': 'struct',
    lStructSize: 'u32',
    hwndOwner: '<HWND>ptr',
    hInstance: '<HMODULE>ptr',
    lpstrFilter: '<>ptr',
    lpstrCustomFilter: '<>ptr',
    nMaxCustFilter: 'u32',
    nFilterIndex: 'u32',
    lpstrFile: '<>ptr',
    nMaxFile: 'u32',
    lpstrFileTitle: '<>ptr',
    nMaxFileTitle: 'u32',
    lpstrInitialDir: '<>ptr',
    lpstrTitle: '<>ptr',
    Flags: 'u32',
    nFileOffset: 'u16',
    nFileExtension: 'u16',
    lpstrDefExt: '<>ptr',
    lCustData: '<>ptr',
    lpfnHook: '<>ptr',
    lpTemplateName: '<>ptr',
    pvReserved: '<>ptr',
    dwReserved: 'u32',
    FlagsEx: 'u32',
} satisfies C_Struct

export const OPENFILENAMEW = /* @__PURE__ */ struct('OPENFILENAMEW', OPENFILENAMEW_DECL)

/** BROWSEINFOW（SHBrowseForFolderW） */
export const BROWSEINFOW_DECL = {
    '#': 'struct',
    hwndOwner: '<HWND>ptr',
    pidlRoot: '<>ptr',
    pszDisplayName: '<>ptr',
    lpszTitle: '<>ptr',
    ulFlags: 'u32',
    lpfn: '<>ptr',
    lParam: '<>ptr',
    iImage: 'i32',
} satisfies C_Struct

export const BROWSEINFOW = /* @__PURE__ */ struct('BROWSEINFOW', BROWSEINFOW_DECL)

// ── WM_NOTIFY 通知结构（NMHDR 必须先定义，各通知结构嵌套其 DECL）────────

// NMHDR = hwndFrom(ptr) + idFrom(ptr) + code(i32)。
// 用 ffi-struct 定义以复现 MSVC/嵌套结构的“尾 padding 传染”（内嵌 NMHDR 占满 24/12 字节）。
// 各通知结构把它作为首字段嵌套（NMHDR_DECL），字段偏移由 struct 按进程位宽推出。
export const NMHDR_DECL = {
    '#': 'struct',
    hwndFrom: '<HWND>ptr',
    idFrom: '<>ptr',
    code: 'i32',
} satisfies C_Struct

export const NMHDR = /* @__PURE__ */ struct('NMHDR', NMHDR_DECL)

export const SYSTEMTIME_DECL = {
    '#': 'struct',
    wYear: 'u16',
    wMonth: 'u16',
    wDayOfWeek: 'u16',
    wDay: 'u16',
    wHour: 'u16',
    wMinute: 'u16',
    wSecond: 'u16',
    wMilliseconds: 'u16',
} satisfies C_Struct

export const SYSTEMTIME = /* @__PURE__ */ struct('SYSTEMTIME', SYSTEMTIME_DECL)

/** DTN_DATETIMECHANGE 通知（DateTimePicker）：NMHDR + dwFlags + SYSTEMTIME */
export const NMDATETIMECHANGE_DECL = {
    '#': 'struct',
    hdr: NMHDR_DECL,
    dwFlags: 'u32',
    st: SYSTEMTIME_DECL,
} satisfies C_Struct

export const NMDATETIMECHANGE = /* @__PURE__ */ struct('NMDATETIMECHANGE', NMDATETIMECHANGE_DECL)

// LITEM = Link 控件项。MAX_LINKID_TEXT = 48，L_MAX_URL_LENGTH = 2048 + 32 + sizeof("://") = 2084；
// 宽字符数组走字符串糖（'u16[N]@utf-16le'），decode 直接得到 string（读到 NUL 为止）。
export const LITEM_DECL = {
    '#': 'struct',
    mask: 'u32',
    iLink: 'i32',
    state: 'u32',
    stateMask: 'u32',
    szID: 'u16[48]@utf-16le',
    szUrl: 'u16[2084]@utf-16le',
} satisfies C_Struct

export const LITEM = /* @__PURE__ */ struct('LITEM', LITEM_DECL)

/** NMLINK = NMHDR + LITEM（Link 的 NM_CLICK 等通知） */
export const NMLINK_DECL = {
    '#': 'struct',
    hdr: NMHDR_DECL,
    item: LITEM_DECL,
} satisfies C_Struct

export const NMLINK = /* @__PURE__ */ struct('NMLINK', NMLINK_DECL)

/** NMCUSTOMDRAW（自绘通知基结构）：嵌套 NMHDR 以复现 MSVC 尾 padding 传染，offsetOf 保证 ia32/x64 均正确 */
export const NMCUSTOMDRAW_DECL = {
    '#': 'struct',
    hdr: NMHDR_DECL,
    dwDrawStage: 'u32',
    hdc: '<HDC>ptr',
    rc: 'i32[4]',
    dwItemSpec: '<>ptr',
    uItemState: 'u32',
    lItemlParam: '<>ptr',
} satisfies C_Struct

export const NMCUSTOMDRAW = /* @__PURE__ */ struct('NMCUSTOMDRAW', NMCUSTOMDRAW_DECL)

/** NMLVCUSTOMDRAW = NMCUSTOMDRAW + 颜色/子项字段（ListView 自绘） */
export const NMLVCUSTOMDRAW_DECL = {
    '#': 'struct',
    hdr: NMHDR_DECL,
    dwDrawStage: 'u32',
    hdc: '<HDC>ptr',
    rc: 'i32[4]',
    dwItemSpec: '<>ptr',
    uItemState: 'u32',
    lItemlParam: '<>ptr',
    clrText: 'u32',
    clrTextBk: 'u32',
    iSubItem: 'i32',
    dwItemType: 'u32',
} satisfies C_Struct

export const NMLVCUSTOMDRAW = /* @__PURE__ */ struct('NMLVCUSTOMDRAW', NMLVCUSTOMDRAW_DECL)

// NMLISTVIEW / NMITEMACTIVATE 前缀字段布局一致（iItem..uChanged）
export const NMLISTVIEW_DECL = {
    '#': 'struct',
    hdr: NMHDR_DECL,
    iItem: 'i32',
    iSubItem: 'i32',
    uNewState: 'u32',
    uOldState: 'u32',
    uChanged: 'u32',
    ptAction: 'i32[2]',
    lParam: '<>ptr',
} satisfies C_Struct

export const NMLISTVIEW = /* @__PURE__ */ struct('NMLISTVIEW', NMLISTVIEW_DECL)

// ── 通用控件（comctl32）结构 ────────────────────────────────────────

export const TCITEMW_DECL = {
    '#': 'struct',
    mask: 'u32',
    dwState: 'u32',
    dwStateMask: 'u32',
    pszText: '<>ptr',
    cchTextMax: 'i32',
    iImage: 'i32',
    lParam: '<>ptr',
} satisfies C_Struct

export const TCITEMW = /* @__PURE__ */ struct('TCITEMW', TCITEMW_DECL)

export const TTTOOLINFOW_DECL = {
    '#': 'struct',
    cbSize: 'u32',
    uFlags: 'u32',
    hwnd: '<HWND>ptr',
    uId: '<>ptr',
    rect: 'i32[4]',
    hinst: '<HMODULE>ptr',
    lpszText: '<>ptr',
    lParam: '<>ptr',
    lpReserved: '<>ptr', // WinXP+ 追加字段（系统 sizeof 含之）
} satisfies C_Struct

export const TTTOOLINFOW = /* @__PURE__ */ struct('TTTOOLINFOW', TTTOOLINFOW_DECL)

export const TVITEM_DECL = {
    '#': 'struct',
    mask: 'u32',
    hItem: '<>ptr',
    state: 'u32',
    stateMask: 'u32',
    pszText: '<>ptr',
    cchTextMax: 'i32',
    iImage: 'i32',
    iSelectedImage: 'i32',
    cChildren: 'i32',
    lParam: '<>ptr',
} satisfies C_Struct

export const TVITEM = /* @__PURE__ */ struct('TVITEM', TVITEM_DECL)

/** TVINSERTSTRUCT：hParent/hInsertAfter + item 内嵌 TVITEM（TreeView 插入项） */
export const TVINSERTSTRUCT_DECL = {
    '#': 'struct',
    hParent: '<>ptr',
    hInsertAfter: '<>ptr',
    item: TVITEM_DECL,
} satisfies C_Struct

export const TVINSERTSTRUCT = /* @__PURE__ */ struct('TVINSERTSTRUCT', TVINSERTSTRUCT_DECL)

/** LVM_SUBITEMHITTEST 的 LVHITTESTINFO（24B）：pt 是入参，iItem/iSubItem 是出参（入参先置 -1） */
export const LVHITTESTINFO_DECL = {
    '#': 'struct',
    pt: 'i32[2]',
    flags: 'u32',
    iItem: 'i32',
    iSubItem: 'i32',
    iGroup: 'i32',
} satisfies C_Struct

export const LVHITTESTINFO = /* @__PURE__ */ struct('LVHITTESTINFO', LVHITTESTINFO_DECL)

export const LVITEMW_DECL = {
    '#': 'struct',
    mask: 'u32',
    iItem: 'i32',
    iSubItem: 'i32',
    state: 'u32',
    stateMask: 'u32',
    pszText: '<>ptr',
    cchTextMax: 'i32',
    iImage: 'i32',
    lParam: '<>ptr',
    iIndent: 'i32',
    iGroupId: 'i32',
    cColumns: 'u32',
    puColumns: '<>ptr',
    piColFmt: '<>ptr',
    iGroup: 'i32',
} satisfies C_Struct

export const LVITEMW = /* @__PURE__ */ struct('LVITEMW', LVITEMW_DECL)

export const LVCOLUMNW_DECL = {
    '#': 'struct',
    mask: 'u32',
    fmt: 'i32',
    cx: 'i32',
    pszText: '<>ptr',
    cchTextMax: 'i32',
    iSubItem: 'i32',
    iImage: 'i32',
    iOrder: 'i32',
    cxMin: 'i32',
    cxDefault: 'i32',
    cxIdeal: 'i32',
} satisfies C_Struct

export const LVCOLUMNW = /* @__PURE__ */ struct('LVCOLUMNW', LVCOLUMNW_DECL)

// ── 消息循环 / 绘制 / 窗口类（user32；偏移经 MinGW 头 x64+ia32 双架构实测）────────

/** MSG（48B x64 / 28B ia32）：GetMessage/PeekMessage/DispatchMessage 的消息槽 */
export const MSG_DECL = {
    '#': 'struct',
    hwnd: '<HWND>ptr',
    message: 'u32',
    wParam: '<>ptr',
    lParam: '<>ptr',
    time: 'u32',
    pt: POINT_DECL,
} satisfies C_Struct

export const MSG = /* @__PURE__ */ struct('MSG', MSG_DECL)

/** PAINTSTRUCT（72B x64 / 64B ia32）：BeginPaint 出参（整结构由 API 写入），EndPaint 归还 */
export const PAINTSTRUCT_DECL = {
    '#': 'struct',
    hdc: '<HDC>ptr',
    fErase: 'i32',
    rcPaint: RECT_DECL,
    fRestore: 'i32',
    fIncUpdate: 'i32',
    rgbReserved: 'u8[32]',
} satisfies C_Struct

export const PAINTSTRUCT = /* @__PURE__ */ struct('PAINTSTRUCT', PAINTSTRUCT_DECL)

/** WNDCLASSEXW（80B x64 / 48B ia32）：RegisterClassExW 入参；cbSize 必须 = WNDCLASSEXW.size */
export const WNDCLASSEXW_DECL = {
    '#': 'struct',
    cbSize: 'u32',
    style: 'u32',
    lpfnWndProc: '<>ptr',
    cbClsExtra: 'i32',
    cbWndExtra: 'i32',
    hInstance: '<HMODULE>ptr',
    hIcon: '<>ptr',
    hCursor: '<>ptr',
    hbrBackground: '<>ptr',
    lpszMenuName: '<>ptr',
    lpszClassName: '<>ptr',
    hIconSm: '<>ptr',
} satisfies C_Struct

export const WNDCLASSEXW = /* @__PURE__ */ struct('WNDCLASSEXW', WNDCLASSEXW_DECL)

// ── 显示模式（user32 EnumDisplaySettingsW/ChangeDisplaySettingsW）────────────────

/** DEVMODEW（220B，双架构同布局）：设备模式（显示 / 打印机共用）。dmFields = DmField.*
 *  决定哪些字段生效。union 的 display 分支平铺（dmPosition/ dmDisplayOrientation/
 *  dmDisplayFixedOutput）—— printer 分支同为 16B，平铺后偏移与 sizeof 均与实测一致。
 *  dmSize/ dmDriverExtra 入参先置（dmSize = DEVMODEW.size；打印机侧 dmDriverExtra 还要
 *  留出对应尾部空间），否则 API 拒绝 */
export const DEVMODEW_DECL = {
    '#': 'struct',
    dmDeviceName: 'u16[32]@utf-16le',
    dmSpecVersion: 'u16',
    dmDriverVersion: 'u16',
    dmSize: 'u16',
    dmDriverExtra: 'u16',
    dmFields: 'u32',
    dmPosition: 'i32[2]',
    dmDisplayOrientation: 'u32',
    dmDisplayFixedOutput: 'u32',
    dmColor: 'i16',
    dmDuplex: 'i16',
    dmYResolution: 'i16',
    dmTTOption: 'i16',
    dmCollate: 'i16',
    dmFormName: 'u16[32]@utf-16le',
    dmLogPixels: 'u16',
    dmBitsPerPel: 'u32',
    dmPelsWidth: 'u32',
    dmPelsHeight: 'u32',
    dmDisplayFlags: 'u32',
    dmDisplayFrequency: 'u32',
    dmICMMethod: 'u32',
    dmICMIntent: 'u32',
    dmMediaType: 'u32',
    dmDitherType: 'u32',
    dmReserved1: 'u32',
    dmReserved2: 'u32',
    dmPanningWidth: 'u32',
    dmPanningHeight: 'u32',
} satisfies C_Struct

export const DEVMODEW = /* @__PURE__ */ struct('DEVMODEW', DEVMODEW_DECL)

// ── 系统版本（ntdll RtlGetVersion）────────────────────────────────────────────

/** RtlGetVersion 的版本信息缓冲（148B，非标准 OSVERSIONINFOW）：按 148 字节分配并把
 *  dwOSVersionInfoSize 填成同值（尾部 128 字节 = szCSDVersion 区），否则 RtlGetVersion
 *  会越界写坏调用方堆导致子进程挂起。标准 OSVERSIONINFOW（宽字符 szCSDVersion[128]）
 *  应为 276B；148 是 win11 上实测过的值，保持不变 */
export const OSVERSIONINFO_148_DECL = {
    '#': 'struct',
    dwOSVersionInfoSize: 'u32',
    dwMajorVersion: 'u32',
    dwMinorVersion: 'u32',
    dwBuildNumber: 'u32',
    dwPlatformId: 'u32',
    szCSDVersion: 'u8[128]',
} satisfies C_Struct

export const OSVERSIONINFO_148 = /* @__PURE__ */ struct('OSVERSIONINFO_148', OSVERSIONINFO_148_DECL)

// ── 进程快照 / 内存统计（toolhelp + psapi，布局来源官方 tlhelp32.h / psapi.h）────────

/** MEMORY_BASIC_INFORMATION（VirtualQueryEx 就地迭代位；x86 28B / x64 48B——两个 ptr
 *  BaseAddress/AllocationBase 随位宽，AllocationProtect 后 u64 RegionSize 自带对齐）。
 *  State/Type 判读用 constants.ts 的 MemState/MemType 枚举；Protect 是位域（保持裸 u32，
 *  用 PageProtect.GUARD 等做位掩码）。 */
export const MEMORY_BASIC_INFORMATION_DECL = {
    '#': 'struct',
    BaseAddress: '<>ptr',
    AllocationBase: '<>ptr',
    AllocationProtect: 'u32',
    RegionSize: 'u64',
    // State/Type 是纯值域（MemState/MemType，gen_const 生成）；Protect 是位域
    // （PAGE_READWRITE|PAGE_GUARD 可组合），值域模型不适配，保持裸 u32。
    State: 'u32@MemState',
    Protect: 'u32',
    Type: 'u32@MemType',
} satisfies C_Struct

export const MEMORY_BASIC_INFORMATION = /* @__PURE__ */ struct('MEMORY_BASIC_INFORMATION',
    MEMORY_BASIC_INFORMATION_DECL)

// State/Type/Protect 的取值常量（MEM_COMMIT/MEM_PRIVATE/PAGE_GUARD 等）由 tools/gen_const.c
// 生成到 constants.ts（MemState / MemType / PageProtect 枚举），不再手写于此。

/** PROCESSENTRY32W（Process32First/Next 就地迭代位；x86 556B / x64 564B——ULONG_PTR
 *  th32DefaultHeapID 随位宽，struct 按 os.arch 推）：调用前须把 offset 0 的 dwSize 预写
 *  成 size（MSDN：不初始化 dwSize 则 Process32First 失败）——alloc() 后
 *  new Uint32Array(buf)[0] = PROCESSENTRY32W.size 一次；First/Next 迭代间复用同一 buf
 *  （API 只改内容不改 dwSize），每轮 N.decode(buf) 读回 */
export const PROCESSENTRY32W_DECL = {
    '#': 'struct',
    dwSize: 'u32',
    cntUsage: 'u32',
    th32ProcessID: 'u32',
    th32DefaultHeapID: '<>ptr',
    th32ModuleID: 'u32',
    cntThreads: 'u32',
    th32ParentProcessID: 'u32',
    pcPriClassBase: 'i32',
    dwFlags: 'u32',
    szExeFile: 'u16[260]@utf-16le',
} satisfies C_Struct

export const PROCESSENTRY32W = /* @__PURE__ */ struct('PROCESSENTRY32W', PROCESSENTRY32W_DECL)

/** MODULEENTRY32W（Module32First/Next 就地迭代位；x86 1072B / x64 1088B——BYTE* +
 *  HMODULE 随位宽）。dwSize 预写同 PROCESSENTRY32W；modBaseAddr/hModule 仅在
 *  th32ProcessID 的进程上下文有效；szModule 定长 256 = MAX_MODULE_NAME32+1 */
export const MODULEENTRY32W_DECL = {
    '#': 'struct',
    dwSize: 'u32',
    th32ModuleID: 'u32',
    th32ProcessID: 'u32',
    GlblcntUsage: 'u32',
    ProccntUsage: 'u32',
    modBaseAddr: '<>ptr',
    modBaseSize: 'u32',
    hModule: '<HMODULE>ptr',
    szModule: 'u16[256]@utf-16le',
    szExePath: 'u16[260]@utf-16le',
} satisfies C_Struct

export const MODULEENTRY32W = /* @__PURE__ */ struct('MODULEENTRY32W', MODULEENTRY32W_DECL)

/** PROCESS_MEMORY_COUNTERS（GetProcessMemoryInfo 出参位；x86 40B / x64 72B）：官方 psapi.h
 *  为 cb + PageFaultCount 后接 8×SIZE_T——SIZE_T 随位宽（非全 DWORD），struct 按 os.arch 推。
 *  调用前 offset 0 的 cb 预写成 size（new Uint32Array(buf)[0] = N.size），实参 u32 cb 同传 size */
export const PROCESS_MEMORY_COUNTERS_DECL = {
    '#': 'struct',
    cb: 'u32',
    PageFaultCount: 'u32',
    PeakWorkingSetSize: '<>ptr',
    WorkingSetSize: '<>ptr',
    QuotaPeakPagedPoolUsage: '<>ptr',
    QuotaPagedPoolUsage: '<>ptr',
    QuotaPeakNonPagedPoolUsage: '<>ptr',
    QuotaNonPagedPoolUsage: '<>ptr',
    PagefileUsage: '<>ptr',
    PeakPagefileUsage: '<>ptr',
} satisfies C_Struct

export const PROCESS_MEMORY_COUNTERS = /* @__PURE__ */ struct('PROCESS_MEMORY_COUNTERS', PROCESS_MEMORY_COUNTERS_DECL)

/** MOUSEINPUT（SendInput 鼠标事件体；x86 24B / x64 32B——dwExtraInfo 是 ULONG_PTR，
 *  随位宽）。dx/dy 相对位移，或 dwFlags 带 MOUSEEVENTF_ABSOLUTE 时为 0-65535 归一化
 *  物理像素（本引擎 SetProcessDPIAware，见 src/main.c，全坐标 API 同空间）；
 *  mouseData 滚轮增量（±120）或 X 系按钮编号（XBUTTON1/2） */
export const MOUSEINPUT_DECL = {
    '#': 'struct',
    dx: 'i32',
    dy: 'i32',
    mouseData: 'u32',
    dwFlags: 'u32',
    time: 'u32',
    dwExtraInfo: '<>ptr',
} satisfies C_Struct

export const MOUSEINPUT = /* @__PURE__ */ struct('MOUSEINPUT', MOUSEINPUT_DECL)

/** KEYBDINPUT（SendInput 键盘事件体；x86 16B / x64 24B）：wVk 虚拟键码，
 *  dwFlags 带 KEYEVENTF_UNICODE 时 wScan = 字符码 */
export const KEYBDINPUT_DECL = {
    '#': 'struct',
    wVk: 'u16',
    wScan: 'u16',
    dwFlags: 'u32',
    time: 'u32',
    dwExtraInfo: '<>ptr',
} satisfies C_Struct

export const KEYBDINPUT = /* @__PURE__ */ struct('KEYBDINPUT', KEYBDINPUT_DECL)

/** INPUT（SendInput 元素；x86 28B / x64 40B）：type（INPUT_MOUSE=0 / INPUT_KEYBOARD=1）
 *  + 三选一 union——C 的 DUMMYUNIONNAME 匿名成员在此命名嵌套（encode 形
 *  {type, data:{mi|ki:{...}}}）。union 随 MOUSEINPUT 的 ULONG_PTR 位宽，x64 下 type 后
 *  自动补 4B padding 使 union 8 对齐（MSVC 布局）。HARDWAREINPUT 不注入，省略不改
 *  尺寸（union 尺寸 = max 成员 = MOUSEINPUT）。dwExtraInfo 是 ULONG_PTR 信息位（非句柄）
 *  → <>ptr 裸档（uintptr 双态先例：WPARAM/LPARAM/void*），恒传 0 */
export const INPUT_DECL = {
    '#': 'struct',
    type: 'u32',
    data: {
        '#': 'union',
        mi: MOUSEINPUT_DECL,
        ki: KEYBDINPUT_DECL,
    } satisfies C_Union,
} satisfies C_Struct

export const INPUT = /* @__PURE__ */ struct('INPUT', INPUT_DECL)

/** NOTIFYICONIDENTIFIER（Shell_NotifyIconGetRect 定位托盘通知图标；x86 28B / x64 40B——
 *  hWnd 是 HWND 随位宽，guidItem = GUID 固定 16B 不随）。定位二法取一：guidItem 非全 0
 *  时忽略 hWnd/uID，否则走 hWnd+uID（deskmon 等自注册图标即此形，与 Shell_NotifyIcon
 *  的 {hwnd,uID} 同源）；guidItem 缺省 = GUID_NULL 走 hWnd+uID。cbSize 调用前填
 *  NOTIFYICONIDENTIFIER.size（cb 结构惯例，见 PROCESS_MEMORY_COUNTERS 同） */
export const NOTIFYICONIDENTIFIER_DECL = {
    '#': 'struct',
    cbSize: 'u32',
    hWnd: '<HWND>ptr',
    uID: 'u32',
    guidItem: 'u32[4]',
} satisfies C_Struct

export const NOTIFYICONIDENTIFIER = /* @__PURE__ */ struct('NOTIFYICONIDENTIFIER', NOTIFYICONIDENTIFIER_DECL)

/** NOTIFYICONDATAW（Shell_NotifyIconW；x86 956B / x64 976B——hWnd/hIcon/hBalloonIcon 随
 *  位宽，GUID 固定 16B；偏移经 mingw 头文件实测对齐）。cbSize 调用前填
 *  NOTIFYICONDATAW.size（cb 结构惯例，同 NOTIFYICONIDENTIFIER / SCROLLINFO）——
 *  本声明取 Vista+ 布局（与 mingw sizeof 一致），XP 上同样可注册（实测）。
 *  szTip/szInfo/szInfoTitle 走宽字符串糖（u16[N]@utf-16le，同 LOGFONTW.lfFaceName）；
 *  图标句柄用裸 <>ptr：LoadImageW 的返回类型由 uType 决定（HICON/HCURSOR/HBITMAP），
 *  绑定给不出品牌——裸地址收品牌指针（子型）无障碍；
 *  uTimeout 与 uVersion 是同址 union，本仓只用前者（恒 0，不走版本协商），
 *  故按单字段 u32 声明而非 union 布局。 */
export const NOTIFYICONDATAW_DECL = {
    '#': 'struct',
    cbSize: 'u32',
    hWnd: '<HWND>ptr',
    uID: 'u32',
    uFlags: 'u32',
    uCallbackMessage: 'u32',
    hIcon: '<>ptr',
    szTip: 'u16[128]@utf-16le',
    dwState: 'u32',
    dwStateMask: 'u32',
    szInfo: 'u16[256]@utf-16le',
    uTimeout: 'u32',
    szInfoTitle: 'u16[64]@utf-16le',
    dwInfoFlags: 'u32',
    guidItem: 'u32[4]',
    hBalloonIcon: '<>ptr',
} satisfies C_Struct

export const NOTIFYICONDATAW = /* @__PURE__ */ struct('NOTIFYICONDATAW', NOTIFYICONDATAW_DECL)

// ════════════════════════════════════════════════════════════════
// Winsock 地址结构（薄封装 sock 模块的 sockaddr 布局；拼装/解码工具在 lib/sockaddr.ts）
// ════════════════════════════════════════════════════════════════

/** IPv4 地址（16B）：sin_family 主机序（struct 写本机序零转换），
 *  sin_port/sin_addr 网络序（u8[] 显式存 BE 字节，无 htons/htonl）。 */
export const SOCKADDR_IN_DECL = {
    '#': 'struct',
    sin_family: 'u16',
    sin_port: 'u8[2]',
    sin_addr: 'u8[4]',
    sin_zero: 'u8[8]',
} satisfies C_Struct

export const SOCKADDR_IN = /* @__PURE__ */ struct('SOCKADDR_IN', SOCKADDR_IN_DECL)

/** IPv6 地址（28B）：sin6_family 主机序，sin6_port/sin6_addr 网络序。 */
export const SOCKADDR_IN6_DECL = {
    '#': 'struct',
    sin6_family: 'u16',
    sin6_port: 'u8[2]',
    sin6_flowinfo: 'u32',
    sin6_addr: 'u8[16]',
    sin6_scope_id: 'u32',
} satisfies C_Struct

export const SOCKADDR_IN6 = /* @__PURE__ */ struct('SOCKADDR_IN6', SOCKADDR_IN6_DECL)

