# react-qw — React Custom Renderer for Win32 GUI

A React reconciler that renders native Win32 controls (buttons, edits, list views, etc.) — no DOM, no Canvas, just Windows HWNDs.

## Quick Start

```ts
import { render, Button, Input } from '../lib/react-qw/index.js'
import { ShowWindow } from '../lib/windows/user32.js'
import { ShowWindowCmd, WindowStyle } from '../constants'

gui.RegisterClass('MyApp')
const hwnd = gui.CreateWindow('MyApp', 'Hello', WindowStyle.OVERLAPPEDWINDOW, 100, 100, 400, 300, null, null)

render(
  <w ws={WindowStyle.VISIBLE} style={{flexDirection:'column', gap:4, width:380, height:260}}>
    <Button onClick={() => alert('clicked')}>Click me</Button>
    <Input placeholder="type something" />
  </w>,
  hwnd
)

ShowWindow(hwnd, ShowWindowCmd.SHOWNORMAL)
```

## API

### render(element, containerHwnd, callback?)

```ts
function render(element: React.ReactElement, container: gui.HWND | RootWindowConfig, callback?: () => void): void
```

`container` can be a raw HWND or a `RootWindowConfig` object. Config-path windows auto re-layout on resize (`WM_SIZE`).

### createRoot(container)

```ts
function createRoot(container: gui.HWND | RootWindowConfig): { hwnd: gui.HWND; render(element: any): void; unmount(): void }
```

Config-path windows get DPI scaling, auto `WM_SIZE` → `forceFlexLayout`, and default class registration with cleanup on `WM_DESTROY`.

### 让内容充满窗口

用 `flexGrow: 1` 让子元素填满父容器，无需手动计算宽高：

```tsx
// 组件根元素用 flexGrow: 1 填满窗口
function MyPanel() {
  return (
    <w type="STATIC" ws={WindowStyle.VISIBLE}
      style={{ flexDirection: 'column', gap: 8, flexGrow: 1 }}>
      <Button>Top</Button>
      <Button>Bottom</Button>
    </w>
  )
}

const root = createRoot({ text: 'My App', width: 400, height: 300 })
root.render(<MyPanel />)
```

完整示例见 [`examples/test_root_window.tsx`](../../examples/test_root_window.tsx)。

---

## JSX

### `<w>` element

The only intrinsic element. Maps to a Win32 window of the class specified by `type`.

| Prop | Type | Description |
|------|------|-------------|
| `type` | `string` | Win32 class name (`BUTTON`, `EDIT`, `STATIC`, `LISTBOX`, etc.) |
| `text` | `string` | Window text / control label |
| `ws` | `number` | Window style flags (OR-ed constants like `WindowStyle.VISIBLE`, imported from `quickwin/constants`) |
| `style` | `WStyle` | Position/size/flexbox properties |
| `disabled` | `boolean` | Calls `EnableWindow` |
| `hidden` | `boolean` | Shows/hides the window |
| `visible` | `boolean` | Shows/hides the window |
| `onEvent` | `((e: WEvent) => number \| void) \| { fn: (e: WEvent & { callOldWndProc: () => number }) => number }` | Raw Win32 message callback (function or object form) |
| `ref` | `React.Ref<gui.HWND>` | Receives the HWND |
| `children` | `string \| number \| ReactNode` | Text content or child elements |

### WStyle

```ts
interface WStyle {
  width?: number; height?: number            // size
  flexDirection?: 'row' | 'column'           // flexbox direction
  justifyContent?: 'flex-start' | 'flex-end' | 'center' | 'space-between' | 'space-around' | 'space-evenly'
  alignItems?: 'flex-start' | 'flex-end' | 'center' | 'stretch'
  alignSelf?: 'auto' | 'flex-start' | 'flex-end' | 'center' | 'stretch'
  gap?: number                               // spacing between children
  flexGrow?: number                          // proportional grow in flex container
}
```

All positioning and sizing is handled by the flex layout system. Parent elements with flex properties (`flexDirection`, etc.) will automatically position their children.

### WEvent

```ts
interface WEvent {
  hwnd: gui.HWND
  msg: number          // WM_* message constant
  wParam: number
  lParam: number
}
```

#### Function form

```ts
onEvent={(e: WEvent) => number | void}
```

`CallWindowProc(oldProc, ...)` runs first. Return a number to override the result, or `undefined` to keep the default.

#### Object form

```ts
onEvent={{ fn: (e: WEvent & { callOldWndProc: () => number }) => number }}
```

`fn` runs **instead of** `oldProc` — no automatic fallback. Call `e.callOldWndProc()` when you want the original class procedure, or `gui.DefWindowProc(...)` for the system default. Must return a `number`.

---

## Components

### Button

Simple clickable button.

```ts
interface ButtonProps {
  children?: string | number | (string | number)[]
  onClick?: () => void
  style?: WStyle
  disabled?: boolean
}
```

### CheckBox

Checkbox with optional controlled/uncontrolled mode.

```ts
interface CheckBoxProps {
  checked?: boolean            // controlled mode
  defaultChecked?: boolean     // initial state (uncontrolled)
  onChange?: (checked: boolean) => void
  label?: string
  style?: WStyle
  disabled?: boolean
}
```

### ComboBox

Dropdown list. `style.height` controls the collapsed selection-field height (matching
sibling controls on both classic and themed Windows).

```ts
interface ComboBoxProps {
  items: string[]
  selectedIndex?: number       // controlled mode
  defaultSelectedIndex?: number
  onChange?: (index: number) => void
  style?: WStyle
  disabled?: boolean
}
```

### DateTimePicker

Date/time picker control.

```ts
interface DateTimePickerProps {
  value?: Date | null          // controlled mode; null = none
  onChange?: (date: Date | null) => void
  defaultValue?: Date
  format?: 'short' | 'long' | 'time'
  allowNone?: boolean          // DTS_SHOWNONE
  updown?: boolean             // DTS_UPDOWN
  style?: WStyle
}
```

### Input

Text input field (single-line or multiline).

```ts
interface InputProps {
  value?: string               // controlled mode
  defaultValue?: string
  onChange?: (value: string) => void
  placeholder?: string
  password?: boolean
  multiline?: boolean
  readonly?: boolean
  number?: boolean
  disabled?: boolean
  style?: WStyle
}
```

### Link

SysLink hyperlink control.

```ts
interface LinkProps {
  href?: string                // default URL if children omitted
  children?: string
  onClick?: (url: string) => void
  style?: WStyle
}
```

### ListBox

Item list.

```ts
interface ListBoxProps {
  items: string[]
  selectedIndex?: number       // controlled mode
  defaultSelectedIndex?: number
  onChange?: (index: number) => void
  style?: WStyle
  disabled?: boolean
  sort?: boolean               // LBS_SORT
}
```

### ListView

Multi-column data table (report mode).

Row icons are optional: pass `icons` (one `iconSize*iconSize*4` BGRA buffer per icon)
plus `getIcon` to pick an index per row. `getIcon` must return `undefined` for rows
without an icon — `0` is a valid index (it selects `icons[0]`), not a "no icon" flag.

```ts
interface ListViewProps<D extends object> {
  columns: Column<D>[]
  data: D[]
  style?: WStyle
  icons?: ArrayBuffer[]        // each iconSize*iconSize*4 BGRA pixels
  iconSize?: number            // default 32
  getIcon?: (record: D, index: number) => number | undefined
}

interface Column<D> {
  name: string                 // column header
  dataIndex?: keyof D
  width?: number
  align?: Align
  render?: (record: D, index: number) => string
  cellStyle?: CellStyle | ((record: D, index: number) => CellStyle)
  onCellClick?: (record: D, index: number) => void
}
```

### ProgressBar

Determinate progress bar.

```ts
interface ProgressBarProps {
  value?: number               // default 0
  max?: number                 // default 100
  style?: WStyle
  smooth?: boolean             // PBS_SMOOTH
}
```

### RadioButton

Radio button with optional controlled/uncontrolled mode.

```ts
interface RadioButtonProps {
  checked?: boolean            // controlled mode
  defaultChecked?: boolean
  onChange?: (checked: boolean) => void
  label?: string
  style?: WStyle
  disabled?: boolean
}
```

### ScrollView

Scrollable container. Wraps children in a STATIC with `WS_HSCROLL`/`WS_VSCROLL` and internal scroll logic.

```ts
interface ScrollViewProps {
  children?: React.ReactNode
  style?: WStyle
}
```

### Slider

Trackbar slider.

```ts
interface SliderProps {
  value: number
  onChange?: (value: number) => void
  min?: number                 // default 0
  max?: number                 // default 100
  vertical?: boolean
  disabled?: boolean
  style?: WStyle
}
```

### Tab

Tab control with per-tab content panels.

```ts
interface TabProps {
  tabs: { title: string; content: ReactNode }[]
  selectedIndex?: number       // controlled mode
  defaultSelectedIndex?: number
  onChange?: (index: number) => void
  style?: WStyle
}
```

### Tooltip

Tooltip attached to a single child element.

```ts
interface TooltipProps {
  text: string
  children: React.ReactElement  // exactly one child
  balloon?: boolean             // use balloon style
}
```

Usage: wraps its single child and shows `text` on hover.

### TreeView

Tree with expandable nodes.

```ts
interface TreeViewProps<D = any> {
  data: TreeNode<D>[]
  onSelect?: (node: TreeNode<D> | null) => void
  defaultSelectedKey?: string
  selectedKey?: string          // controlled mode
  style?: WStyle
}

interface TreeNode<D = any> {
  key?: string
  label: string
  children?: TreeNode<D>[]
}
```

---

## File Structure

```
lib/react-qw/
  index.ts         — render(), createRoot(), component re-exports
  reconciler.ts    — react-reconciler host config, flex layout, instance management
  jsx.d.ts         — JSX type declarations (WStyle, WEvent, <w> intrinsic)
  props.ts         — applyProps: applies React props to HWND (text, style, disabled, etc.)
  layout.ts        — calculateFlexLayout: simplified flexbox layout engine
  components/
    index.ts       — re-exports all components
    Button.tsx
    CheckBox.tsx
    ComboBox.tsx
    DateTimePicker.tsx
    Input.tsx
    Link.tsx
    ListBox.tsx
    ListView.tsx
    ProgressBar.tsx
    RadioButton.tsx
    ScrollView.tsx
    Slider.tsx
    Tab.tsx
    Tooltip.tsx
    TreeView.tsx
```
