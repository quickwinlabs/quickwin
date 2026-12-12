// Winsock sockaddr 地址工具（薄封装 sock 模块的 sockaddr 拼装/解码）。
// 只放地址算法与拼装：SOCKADDR_IN/IN6 的 Win32 结构定义在 ./windows/structs.ts
// （全仓库 Win32 结构集中点），这里复用其 encode/decode。
import type { Ptr, PtrArrayBuffer } from './ffi/ctype.js'
import { AddrFamily } from '../constants'
import { U8, U32 } from './ffi/scalar.js'
import { SOCKADDR_IN, SOCKADDR_IN6 } from './windows/structs.js'

/** 端口 → 网络序 2 字节（winsock sin_port 是 BE）。 */
export function portBE(port: number): [number, number] {
    return [(port >> 8) & 0xff, port & 0xff]
}

/** 网络序 2 字节 → 端口（portBE 的逆；只读低 2 字节）。 */
export function portFromBE(be: readonly number[]): number {
    return (be[0]! << 8) | be[1]!
}

/** 点分 IPv4 → 4 字节（网络序）。纯算术，不依赖 inet_pton（XP 无此导出）。 */
export function ipv4ToBytes(ip: string): [number, number, number, number] {
    const p = ip.split('.')
    if (p.length !== 4) throw new Error('not an IPv4 address: ' + ip)
    return [Number(p[0]), Number(p[1]), Number(p[2]), Number(p[3])]
}

/** IPv6 字面量检测（含 ':'）。域名不含 ':'，resolve 后按结果再判更准。 */
export function isIPv6(host: string): boolean {
    return host.indexOf(':') >= 0
}

/** 16 字节 IPv6 网络序——u8[16] 的 encode 值形（parseIPv6 直出元组，免强转）。 */
export type IPv6Bytes = [
    number, number, number, number, number, number, number, number,
    number, number, number, number, number, number, number, number,
]

/** IPv6 字符串 → 16 字节（网络序，16 元组直出 u8[16] encode 位）。支持 :: 压缩与 ::ffff:a.b.c.d 结尾。 */
export function parseIPv6(ip: string): IPv6Bytes {
    const bytes = new Array<number>(16).fill(0)
    const dc = ip.indexOf('::')
    const head = dc >= 0 ? ip.slice(0, dc) : ip
    const tail = dc >= 0 ? ip.slice(dc + 2) : ''

    const groups = (part: string): number[] => {
        if (part === '') return []
        const out: number[] = []
        for (const seg of part.split(':')) {
            if (seg === '') continue
            const dot = seg.indexOf('.')
            if (dot >= 0) {
                const v4 = ipv4ToBytes(seg)
                out.push((v4[0]! << 8) | v4[1]!, (v4[2]! << 8) | v4[3]!)
            } else {
                const n = parseInt(seg, 16)
                if (Number.isNaN(n) || n < 0 || n > 0xffff) throw new Error('bad IPv6: ' + ip)
                out.push(n)
            }
        }
        return out
    }

    const h = groups(head)
    const t = groups(tail)
    if (h.length + t.length > 8) throw new Error('bad IPv6: ' + ip)
    const all = [...h, ...new Array<number>(8 - h.length - t.length).fill(0), ...t]
    for (let i = 0; i < 8; i++) {
        bytes[i * 2] = (all[i]! >> 8) & 0xff
        bytes[i * 2 + 1] = all[i]! & 0xff
    }
    // 函数恒产出 16 字节（分组数校验在上）；元组即 u8[16] encode 入参形
    return bytes as IPv6Bytes
}

/** 16 字节（网络序）→ IPv6 字符串，RFC 4291 最长 0 段压缩。 */
export function formatIPv6(bytes: number[]): string {
    const groups: number[] = []
    for (let i = 0; i < 16; i += 2) groups.push((bytes[i]! << 8) | bytes[i + 1]!)

    let bestStart = -1, bestLen = 0
    let curStart = -1, curLen = 0
    for (let i = 0; i < 8; i++) {
        if (groups[i] === 0) {
            if (curStart < 0) curStart = i
            curLen++
        } else {
            if (curLen > bestLen) { bestStart = curStart; bestLen = curLen }
            curStart = -1; curLen = 0
        }
    }
    if (curLen > bestLen) { bestStart = curStart; bestLen = curLen }
    if (bestLen < 2) bestStart = -1

    const parts: string[] = []
    for (let i = 0; i < 8; i++) {
        if (bestStart >= 0 && i >= bestStart && i < bestStart + bestLen) {
            if (i === bestStart) parts.push('')
            continue
        }
        parts.push(groups[i]!.toString(16))
    }
    return parts.join(':')
}

/** sockaddr 指针品牌并集（v4 16B / v6 28B）——sock.connect/bind/sendto 的 addrPtr 位。 */
export type SockAddrPtr = Ptr<'SOCKADDR_IN'> | Ptr<'SOCKADDR_IN6'>

/** 拼 winsock sockaddr（v4 16B / v6 28B），返回可直接喂 sock.connect/bind/sendto 的指针+长度。
 *  host 为 ':' 判 v6（IPv6 字面量）；family 供调用方建正确 family 的 socket。
 *  `.ptr` 品牌化 `SockAddrPtr`（v4/v6 并集，sock 模块签名以此收窄指针），底层是
 *  SOCKADDR_IN/IN6 缓冲（encode 直出，无强转）。
 *  `keep` 是底层 buffer 的保活引用——调用方必须让返回对象（含 keep）活到 winsock 调用
 *  之后，否则 GC 回收 ArrayBuffer 会使 .ptr 悬垂（.ptr 是 JS ArrayBuffer 的数据指针，
 *  非独立分配）。调用方用 `const sa = makeSockaddr(...)` 保持作用域即可。 */
export function makeSockaddr(host: string, port: number): { ptr: SockAddrPtr; len: number; family: AddrFamily; keep: PtrArrayBuffer } {
    if (isIPv6(host)) {
        const sa = SOCKADDR_IN6.encode({
            sin6_family: AddrFamily.AF_INET6,
            sin6_port: portBE(port),
            sin6_flowinfo: 0,
            sin6_addr: parseIPv6(host),
            sin6_scope_id: 0,
        })
        return { ptr: sa.ptr, len: sa.byteLength, family: AddrFamily.AF_INET6, keep: sa }
    }
    const sa = SOCKADDR_IN.encode({
        sin_family: AddrFamily.AF_INET,
        sin_port: portBE(port),
        sin_addr: ipv4ToBytes(host),
        sin_zero: [0, 0, 0, 0, 0, 0, 0, 0],
    })
    return { ptr: sa.ptr, len: sa.byteLength, family: AddrFamily.AF_INET, keep: sa }
}

/** 解码 sockaddr 出参（sockaddr_storage 缓冲或 sockaddr_in/in6 前段）。
 *  family 按主机序（LE）读；port/addr 按网络序。返回 null 表示未知 family。 */
export function decodeSockaddr(buf: ArrayBuffer): { addr: string; port: number } | null {
    if (buf.byteLength < 2) return null
    const family = new DataView(buf).getUint16(0, true)
    if (family === AddrFamily.AF_INET) {
        const s = SOCKADDR_IN.decode(buf.slice(0, SOCKADDR_IN.size))
        return {
            addr: Array.from(s.sin_addr).join('.'),
            port: portFromBE(s.sin_port),
        }
    }
    if (family === AddrFamily.AF_INET6) {
        const s = SOCKADDR_IN6.decode(buf.slice(0, SOCKADDR_IN6.size))
        return {
            addr: formatIPv6(Array.from(s.sin6_addr)),
            port: portFromBE(s.sin6_port),
        }
    }
    return null
}

/** winsock 出参地址缓冲（sockaddr_storage 128B + in/out 长度槽，入 128）。
 *  getsockname/recvfrom/accept 每次调用前需 reset()（winsock 会回写实际字节数到 len 槽）。 */
export function allocSockaddrStorage() {
    const storage = U8.alloc(128)
    // len 槽初值 128：encode(v) = 分配 1 元素 + 写初值（本机序 LE，与 winsock in/out len 一致）。
    // 用 U32.alloc 零填充会得 0，导致 getsockname/recvfrom 以 0 长度调用失败（WSAEFAULT）。
    const len = U32.encode(128)
    const reset = () => U32.encode(128, len)
    return {
        storage,
        len,
        /** len 槽重置为 128（in/out 语义：入=缓冲容量，winsock 回写出参实际字节数）。 */
        reset,
        /** 读回 winsock 回写的实际字节数。 */
        actual() { return U32.decode(len) },
    }
}
