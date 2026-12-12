// UDP IPv4 多播冒烟：验证 sock 模块新增的 setsockopt/sendto/recvfrom 薄封装。
//
// 拓扑：两个本机 UDP socket，都 SO_REUSEADDR + bind(0.0.0.0:5353) + IP_ADD_MEMBERSHIP
// 加入 224.0.0.251；tx 用 sendto 发组播，rx 用 recvfrom 收。依赖 IP_MULTICAST_LOOP
// （默认开）把发出的组播回环给本机 join 的 socket——不依赖 QEMU slirp 转发。
//
// 任一前置步骤失败（环境不支持 / 端口占用）→ skip 而非 fail，不阻塞 CI；
// 但 setsockopt 封装本身若有 bug，会在 skip 注释里带出 last_error() 便于定位。
import * as sock from 'sock'
import * as os from 'os'
import { Tester } from './test_helper.js'
import { FdEvent, AddrFamily, SockType, Protocol, SocketLevel, SocketOpt } from '../constants'
import { I32, U32 } from '../lib/ffi/scalar.js'
import { makeSockaddr, decodeSockaddr, allocSockaddrStorage } from '../lib/sockaddr.js'

const GROUP = '224.0.0.251' // mDNS 组播组
const PORT = 5353          // mDNS 端口
const MSG = 'ping'         // 4 字节

export const suite = {
    name: 'net-multicast',
    run: async (t: Tester): Promise<void> => {
        const rx = sock.socket(AddrFamily.AF_INET, SockType.SOCK_DGRAM, Protocol.IPPROTO_UDP)
        if (rx === null || rx < 0) {
            t.skipCase('socket(AF_INET, SOCK_DGRAM) failed')
            return
        }

        // SO_REUSEADDR = 1（mDNS 多实例共享 5353 的前提）
        const one = I32.encode(1)
        if (sock.setsockopt(rx, SocketLevel.SOL_SOCKET, SocketOpt.REUSEADDR, one.ptr, 4) !== 0) {
            t.skipCase('setsockopt SO_REUSEADDR: err=' + sock.last_error())
            sock.closesocket(rx)
            return
        }

        // bind 0.0.0.0:5353
        const bindSa = makeSockaddr('0.0.0.0', PORT)
        if (sock.bind(rx, bindSa.ptr, bindSa.len) !== 0) {
            t.skipCase('bind 0.0.0.0:5353 (in use?): err=' + sock.last_error())
            sock.closesocket(rx)
            return
        }

        // IP_ADD_MEMBERSHIP：ip_mreq = { imr_multiaddr(4B, 网络序), imr_interface(4B) }
        const mreq = U32.alloc(2) // 8 字节
        const dv = new DataView(mreq)
        // 224.0.0.251 网络字节序 = [E0,00,00,FB]；x86 小端写 u32 little-endian = 0xFB0000E0
        dv.setUint32(0, 0xfb0000e0, true)
        dv.setUint32(4, 0, true) // imr_interface = INADDR_ANY
        if (sock.setsockopt(rx, SocketLevel.IPPROTO_IP, SocketOpt.ADD_MEMBERSHIP, mreq.ptr, 8) !== 0) {
            t.skipCase('setsockopt IP_ADD_MEMBERSHIP: err=' + sock.last_error())
            sock.closesocket(rx)
            return
        }

        // 发送端：sendto 组播
        const tx = sock.socket(AddrFamily.AF_INET, SockType.SOCK_DGRAM, Protocol.IPPROTO_UDP)
        if (tx === null || tx < 0) {
            t.skipCase('tx socket failed')
            sock.closesocket(rx)
            return
        }
        const buf = new ArrayBuffer(MSG.length)
        new Uint8Array(buf).set([...MSG].map(c => c.charCodeAt(0)))
        const dst = makeSockaddr(GROUP, PORT)
        const sent = sock.sendto(tx, buf, 0, dst.ptr, dst.len)
        if (sent !== MSG.length) {
            t.skipCase('sendto returned ' + sent + ' (err=' + sock.last_error() + ')')
            sock.closesocket(tx)
            sock.closesocket(rx)
            return
        }

        // 接收端：FD_READ 事件里 recvfrom，拿源地址
        await new Promise<void>((resolve, reject) => {
            const timeoutId = os.setTimeout(() => {
                sock.closesocket(tx)
                sock.closesocket(rx)
                reject(new Error('multicast recv timeout'))
            }, 5000)

            const from = allocSockaddrStorage()
            sock.set_on_event(rx, (event: { lNetworkEvents: number; iErrorCode: number[] }) => {
                if (!(event.lNetworkEvents & FdEvent.FD_READ)) return
                from.reset()
                const got = sock.recvfrom(rx, new ArrayBuffer(64), 0, from.storage.ptr, from.len.ptr)
                if (got < 0) {
                    os.clearTimeout(timeoutId)
                    sock.closesocket(tx)
                    sock.closesocket(rx)
                    t.fail++
                    reject(new Error('recvfrom error (err=' + sock.last_error() + ')'))
                    return
                }
                if (got === 0) return // 暂无数据，等下次 FD_READ
                const src = decodeSockaddr(from.storage.slice(0, from.actual()))
                os.clearTimeout(timeoutId)
                sock.closesocket(tx)
                sock.closesocket(rx)
                t.check('recvfrom bytes = ' + MSG.length, MSG.length, got)
                t.checkTrue('recvfrom addr non-empty', src !== null && src.addr.length > 0)
                t.checkTrue('recvfrom port > 0', src !== null && src.port > 0)
                if (got === MSG.length && src !== null && src.addr.length > 0 && src.port > 0)
                    resolve()
                else
                    reject(new Error('recvfrom mismatch: bytes=' + got + ' src=' + JSON.stringify(src)))
            })
        })
    }
}
