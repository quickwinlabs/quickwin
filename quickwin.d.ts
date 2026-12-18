/// <reference path="constants.ts" />
interface ImportMeta {
    url: string
}

/** Provides the command line arguments. The first argument is the script name. */
declare var scriptArgs: string[];
/** Print the arguments separated by spaces and a trailing newline. */
declare function print(...args: unknown[]): void;
/** Same as print(). */
declare const console: Console

declare const navigator: {
    appVersion: string
    userAgent: string
}

interface Console {
    /** Same as print(). */
    log: (...args: unknown[]) => void
}


type UnknownRecord = Record<string, unknown>

declare namespace WebAssembly {
    interface Module { }
    interface Instance<E extends UnknownRecord = UnknownRecord> {
        exports: E
    }
    interface Global {
        value: unknown
        valueOf(): unknown
    }
    interface GlobalDescriptor {
        value: 'i32' | 'i64' | 'f32' | 'f64'
        mutable?: boolean
    }
    interface Memory {
        readonly buffer: ArrayBuffer
        grow(delta: number): number
    }
    interface MemoryDescriptor {
        initial: number
        maximum?: number
    }
}

declare const WebAssembly: {
    validate(buffer: ArrayBuffer): boolean
    compile(buffer: ArrayBuffer): Promise<WebAssembly.Module>
    instantiate<E extends UnknownRecord = UnknownRecord>(buffer: ArrayBuffer, importObject?: unknown): Promise<{ module: WebAssembly.Module; instance: WebAssembly.Instance<E> }>
    instantiate<E extends UnknownRecord = UnknownRecord>(module: WebAssembly.Module, importObject?: unknown): Promise<WebAssembly.Instance<E>>
    Module: {
        new(buffer: ArrayBuffer): WebAssembly.Module
        exports(module: WebAssembly.Module): { name: string; kind: string }[]
        imports(module: WebAssembly.Module): { module: string; name: string; kind: string }[]
    }
    Instance: {
        /**
         * WAMR 限制：
         * - 导入的 Global 在实例化时会 snapshot 值，之后无法与宿主或其他实例共享
         * - 不支持 mutable imported global 的实时同步
         */
        new<E extends UnknownRecord = UnknownRecord>(module: WebAssembly.Module, importObject?: unknown): WebAssembly.Instance<E>
    }
    Global: {
        new(descriptor: WebAssembly.GlobalDescriptor, value?: unknown): WebAssembly.Global
    }
    Memory: {
        new(descriptor: WebAssembly.MemoryDescriptor): WebAssembly.Memory
    }
}

interface Event {
    readonly type: string;
}

interface MessageEvent {
    readonly type: string;
    readonly data: unknown;
}

interface CloseEvent {
    readonly type: string;
    readonly code: number;
    readonly reason: string;
    readonly wasClean: boolean;
}

declare module "std" {
    interface FILE {
        /** Close the file. Return 0 if OK or `-errno` in case of I/O error. */
        close(): number;
        /** Outputs the string with the UTF-8 encoding. */
        puts(str: string): void;
        /**
         * Formatted printf.
         * The same formats as the standard C library `printf` are supported.
         * Integer format types (e.g. `%d`) truncate the Numbers or BigInts to 32 bits.
         * Use the `l` modifier (e.g. `%ld`) to truncate to 64 bits.
         */
        printf(fmt: string, ...args: unknown[]): void;
        /** Flush the buffered file. */
        flush(): void;
        /** Seek to a give file position (whence is `std.SEEK_*`). `offset` can be a number or a bigint. Return 0 if OK or `-errno` in case of I/O error. */
        seek(offset: number | bigint, whence: number): number;
        /** Return the current file position. */
        tell(): number;
        /** Return the current file position as a bigint. */
        tello(): bigint;
        /** Return true if end of file. */
        eof(): boolean;
        /** Return the associated OS handle. */
        fileno(): import("os").Fd;
        /** Return true if there was an error. */
        error(): boolean;
        /** Clear the error indication. */
        clearerr(): void;
        /** Read `length` bytes from the file to the ArrayBuffer `buffer` at byte position `position` (wrapper to the libc `fread`). */
        read(buffer: ArrayBuffer, position: number, length: number): number;
        /** Write `length` bytes to the file from the ArrayBuffer `buffer` at byte position `position` (wrapper to the libc `fwrite`). */
        write(buffer: ArrayBuffer, position: number, length: number): number;
        /** Return the next line from the file, assuming UTF-8 encoding, excluding the trailing line feed. */
        getline(): string | null;
        /** Read `max_size` bytes from the file and return them as a string assuming UTF-8 encoding. If `max_size` is not present, the file is read up its end. */
        readAsString(max_size?: number): string | null;
        /** Return the next byte from the file. Return -1 if the end of file is reached. */
        getByte(): number;
        /** Write one byte to the file. */
        putByte(c: number): void;
    }

    interface UrlGetOptions {
        /** Boolean (default = false). If true, the response is an ArrayBuffer instead of a string. */
        binary?: boolean;
        /** Boolean (default = false). If true, return the an object contains the properties `response`, `responseHeaders`, `status`. */
        full?: boolean;
    }

    interface UrlGetFullResult {
        response: string | ArrayBuffer | null;
        responseHeaders: string;
        status: number;
    }

    interface EvalScriptOptions {
        /** Boolean (default = false). If true, error backtraces do not list the stack frames below the evalScript. */
        backtrace_barrier?: boolean;
        /** Boolean (default = false). If true, `await` is accepted in the script and a promise is returned. */
        async?: boolean;
    }

    /** Exit the process. */
    function exit(n: number): never;
    /** Evaluate the string `str` as a script (global eval). */
    function evalScript(str: string, options?: EvalScriptOptions): unknown;
    /** Evaluate the file `filename` as a script (global eval). */
    function loadScript(filename: string): unknown;
    /** Load the file `filename` and return it as a string assuming UTF-8 encoding. Return `null` in case of I/O error. */
    function loadFile(filename: string): string | null;
    /** Open a file (wrapper to the libc `fopen()`). Return the FILE object or `null` in case of I/O error. If `errorObj` is not undefined, set its `errno` property to the error code or to 0 if no error occured. */
    function open(filename: string, flags: string, errorObj?: { errno: number }): FILE | null;
    /** Open a process by creating a pipe (wrapper to the libc `popen()`). Return the FILE object or `null` in case of I/O error. If `errorObj` is not undefined, set its `errno` property to the error code or to 0 if no error occured. */
    function popen(command: string, flags: string, errorObj?: { errno: number }): FILE | null;
    /** Open a file from a file handle (wrapper to the libc `fdopen()`). Return the FILE object or `null` in case of I/O error. If `errorObj` is not undefined, set its `errno` property to the error code or to 0 if no error occured. */
    function fdopen(fd: number, flags: string, errorObj?: { errno: number }): FILE | null;
    /** Open a temporary file. Return the FILE object or `null` in case of I/O error. If `errorObj` is not undefined, set its `errno` property to the error code or to 0 if no error occured. */
    function tmpfile(errorObj?: { errno: number }): FILE | null;
    /** Equivalent to `std.out.puts(str)`. */
    function puts(str: string): void;
    /** Equivalent to `std.out.printf(fmt, ...args)`. */
    function printf(fmt: string, ...args: unknown[]): void;
    /** Equivalent to the libc sprintf(). */
    function sprintf(fmt: string, ...args: unknown[]): string;

    /** Wrappers to the libc file `stdout`. */
    const out: FILE;
    /** Wrappers to the libc file `stderr`. */
    const err: FILE;

    /**
     * Enumeration object containing the integer value of common errors
     * (additional error codes may be defined):
     */
    namespace Error {
        const EINVAL: number;
        const EIO: number;
        const EACCES: number;
        const EEXIST: number;
        const ENOSPC: number;
        const ENOSYS: number;
        const EBUSY: number;
        const ENOENT: number;
        const EPERM: number;
        const EPIPE: number;
        const EBADF: number;
    }

    /**
     * Parse `str` using a superset of `JSON.parse`. The superset is very close to the JSON5 specification.
     * Extensions: comments, unquoted properties, trailing comma, single quoted strings, hex/octal/binary integers, NaN, Infinity, etc.
     */
    function parseExtJSON(str: string): unknown;
    function __printObject(val: unknown): void;
    /** Return a string that describes the error `errno`. */
    function strerror(errno: number): string;
    /** Manually invoke the cycle removal algorithm. The cycle removal algorithm is automatically started when needed, so this function is useful in case of specific memory constraints or for testing. */
    function gc(): void;
    /** Return the value of the environment variable `name` or `undefined` if it is not defined. Windows 下按 UTF-8 返回，非 ASCII（中文等）正确。 */
    function getenv(name: string): string | undefined;
    /** Set the value of the environment variable `name` to the string `value`. Windows 下按 UTF-8 写入，非 ASCII（中文等）正确。 */
    function setenv(name: string, value: string): void;
    /** Delete the environment variable `name`. */
    function unsetenv(name: string): void;
    /** Return an object containing the environment variables as key-value pairs. Windows 下键值均按 UTF-8，非 ASCII（中文等）正确。 */
    function getenviron(): Record<string, string>;
    /** Download `url` using the curl command line utility. */
    function urlGet(url: string, options?: UrlGetOptions): string | ArrayBuffer | UrlGetFullResult | null;

    /** Constants for seek(). */
    const SEEK_SET: number;
    const SEEK_CUR: number;
    const SEEK_END: number;
}

/** Wrappers to the libc file `stdin`. */
declare module "std" {
    const _in: FILE;
    export { _in as in };
}

declare module "os" {
    type Fd = number & { readonly __brand: unique symbol };

    interface StatResult {
        dev: number;
        ino: number;
        mode: number;
        nlink: number;
        uid: number;
        gid: number;
        rdev: number;
        size: number;
        blocks: number;
        atime: number;
        mtime: number;
        ctime: number;
    }

    /** Open a file. Return a handle or < 0 if error. */
    function open(filename: string, flags: number, mode?: number): Fd | null;
    /** Close the file handle `fd`. */
    function close(fd: Fd): number;
    /** Seek in the file. Use `std.SEEK_*` for `whence`. `offset` is either a number or a bigint. If `offset` is a bigint, a bigint is returned too. */
    function seek(fd: Fd, offset: number | bigint, whence: number): number | bigint;
    /** Read `length` bytes from the file handle `fd` to the ArrayBuffer `buffer` at byte position `offset`. Return the number of read bytes or < 0 if error. */
    function read(fd: Fd, buffer: ArrayBuffer, offset: number, length: number): number;
    /** Write `length` bytes to the file handle `fd` from the ArrayBuffer `buffer` at byte position `offset`. Return the number of written bytes or < 0 if error. */
    function write(fd: Fd, buffer: ArrayBuffer, offset: number, length: number): number;
    /** Return `true` if `fd` is a TTY (terminal) handle. */
    function isatty(fd: Fd): boolean;
    /** Return the TTY size as `[width, height]` or `null` if not available. */
    function ttyGetWinSize(fd: Fd): [number, number] | null;
    /** Set the TTY in raw mode. */
    function ttySetRaw(fd: Fd): void;
    /** Remove a file. Return 0 if OK or `-errno`. */
    function remove(filename: string): number;
    /** Rename a file. Return 0 if OK or `-errno`. */
    function rename(oldname: string, newname: string): number;
    /** Return `[str, err]` where `str` is the canonicalized absolute pathname of `path` and `err` the error code. */
    function realpath(path: string): [string, number];
    /** Return `[str, err]` where `str` is the current working directory and `err` the error code. */
    function getcwd(): [string, number];
    /** Change the current directory. Return 0 if OK or `-errno`. */
    function chdir(path: string): number;
    /** Create a directory at `path`. Return 0 if OK or `-errno`. */
    function mkdir(path: string, mode?: number): number;
    /** Return `[obj, err]` where `obj` is an object containing the file status of `path`. `err` is the error code. */
    function stat(path: string): [StatResult, number];
    /** Change the access and modification times of the file `path`. The times are specified in milliseconds since 1970. Return 0 if OK or `-errno`. */
    function utimes(path: string, atime: number, mtime: number): number;
    /** Return `[array, err]` where `array` is an array of strings containing the filenames of the directory `path`. `err` is the error code. */
    function readdir(path: string): [string[], number];
    /** Add a read handler to the file handle `fd`. `func` is called each time there is data pending for `fd`. A single read handler per file handle is supported. Use `func = null` to remove the handler. */
    function setReadHandler(fd: Fd, func: (() => void) | null): void;
    /** Add a write handler to the file handle `fd`. `func` is called each time data can be written to `fd`. A single write handler per file handle is supported. Use `func = null` to remove the handler. */
    function setWriteHandler(fd: Fd, func: (() => void) | null): void;
    /** Call the function `func` when the signal `signal` happens. Only a single handler per signal number is supported. Use `null` to set the default handler or `undefined` to ignore the signal. Signal handlers can only be defined in the main thread. */
    function signal(signal: number, func: (() => void) | null | undefined): void;
    /** Sleep during `delay_ms` milliseconds. */
    function sleep(delay_ms: number): void;
    /** Asynchronouse sleep during `delay_ms` milliseconds. Returns a promise. */
    function sleepAsync(delay_ms: number): Promise<void>;
    /** Return a timestamp in milliseconds with more precision than `Date.now()`. */
    function now(): number;
    type TimerId = number & { readonly __brand: unique symbol };
    /** Call the function `func` after `delay` ms. Return a handle to the timer. */
    function setTimeout(func: () => void, delay: number): TimerId;
    /** Cancel a timer. */
    function clearTimeout(id: TimerId): void;

    /** POSIX open flags. */
    const O_RDONLY: number;
    const O_WRONLY: number;
    const O_RDWR: number;
    const O_APPEND: number;
    const O_CREAT: number;
    const O_EXCL: number;
    const O_TRUNC: number;
    /** (Windows specific). Open the file in text mode. The default is binary mode. */
    const O_BINARY: number;
    /** (Windows specific). Open the file in text mode. The default is binary mode. */
    const O_TEXT: number;

    /** POSIX signal numbers. */
    const SIGINT: number;
    const SIGABRT: number;
    const SIGFPE: number;
    const SIGILL: number;
    const SIGSEGV: number;
    const SIGTERM: number;

    /** Constants to interpret the `mode` property returned by `stat()`. They have the same value as in the C system header `sys/stat.h`. */
    const S_IFMT: number;
    const S_IFIFO: number;
    const S_IFCHR: number;
    const S_IFDIR: number;
    const S_IFBLK: number;
    const S_IFREG: number;

    class Worker {
        /** Constructor to create a new thread (worker) with an API close to the `WebWorkers`. `module_filename` is a file path, `http(s)://` URL, or `data:text/javascript;base64,...` URL executed in the newly created thread. */
        constructor(module_filename: string);
        /** Send a message to the corresponding worker. `msg` is cloned in the destination worker using an algorithm similar to the `HTML` structured clone algorithm. */
        postMessage(msg: unknown): void;
        /** Getter and setter. Set a function which is called each time a message is received. The function is called with a single argument. It is an object with a `data` property containing the received message. */
        onmessage: ((event: { data: unknown }) => void) | null;
        /** In the created worker, `Worker.parent` represents the parent worker and is used to send or receive messages. */
        static parent: Worker;
    }

    /** Process architecture (pointer width): `"x64"` or `"ia32"`. */
    const arch: string;
}

declare module "sock" {
    type SockHandle = number & { readonly __brand: unique symbol };
    type SockFd = number & { readonly __brand: unique symbol };
    // 枚举唯一定义在 constants.ts（真实 .ts，tsc/esbuild 均内联）；此处别名仅供签名引用，
    // 使用方请直接 import { AddrFamily } from 'quickwin/constants'。
    type AddrFamily = import('./constants').AddrFamily;
    type SockType = import('./constants').SockType;
    type Protocol = import('./constants').Protocol;
    type Shutdown = import('./constants').Shutdown;
    // sock 模块指针参数按 FFI 品牌化约定收窄（运行期仍是 number，类型层收窄）：
    //  addrPtr 恒非空（makeSockaddr 品牌 SockAddrPtr = Ptr<'SOCKADDR_IN'>|Ptr<'SOCKADDR_IN6'>）；
    //  出参缓冲/长度槽是调用方 U8/U32.alloc().ptr（Ptr<'u8'> / Ptr<'u32'>）；
    //  accept 的对端地址可选 → 重载强制成对。
    type Ptr<N extends string> = import('./lib/ffi/ctype').Ptr<N>;
    type SockAddrPtr = import('./lib/sockaddr').SockAddrPtr;

    function socket(domain?: AddrFamily, type?: SockType, protocol?: Protocol): SockHandle;
    function connect(sock: SockHandle, addrPtr: SockAddrPtr, addrLen: number): number;
    /** bind(sock, addrPtr, addrLen) — 拼好的 winsock sockaddr 指针+长度（调用方用 ffi struct 自拼）；失败返回 -1 */
    function bind(sock: SockHandle, addrPtr: SockAddrPtr, addrLen: number): number;
    /** listen(sock, backlog?) — 成功后该 socket 转为监听模式，on_event 会收到 FD_ACCEPT */
    function listen(sock: SockHandle, backlog?: number): number;
    /** accept(sock) — 接受一个连接，返回新 handle（已绑事件）；无可接受连接时返回 null。
     *  不需要对端地址时用本重载（C 侧传 NULL）。 */
    function accept(sock: SockHandle): SockHandle | null;
    /** accept(sock, fromPtr, fromLenPtr) — 同上，但 winsock 回填对端地址：fromPtr 是调用方分配的
     *  sockaddr_storage 出参（≥128B，U8.alloc(128).ptr），fromLenPtr 指向 in/out 长度
     *  （入 128，U32.alloc(1).ptr）。两参必须成对给出（本重载强制）。 */
    function accept(sock: SockHandle, fromPtr: Ptr<'u8'>, fromLenPtr: Ptr<'u32'>): SockHandle | null;
    /** getsockname(sock, namePtr, nameLenPtr) — 回填本地绑定地址到调用方缓冲（sockaddr_storage + in/out 长度）。
     *  返回 getsockname 原值（0/-1）；地址由调用方解码。 */
    function getsockname(sock: SockHandle, namePtr: Ptr<'u8'>, nameLenPtr: Ptr<'u32'>): number;
    /** send(sock, buf, flags?) — 返回实际送出字节数；非阻塞缓冲满返回 0（入队等 FD_WRITE 重发）；真错误返回 -1 */
    function send(sock: SockHandle, buf: ArrayBuffer, flags?: number): number;
    /** recv(sock, buf, flags?) — 读入调用方提供的 buf，零拷贝。
     *  返回 >0 实际字节数 / 0 暂时无数据（非阻塞，等下次 FD_READ 重试）/ -1 socket 已不可用
     *  （优雅关闭或真错误，两者都意味着别再要了；用 last_error() 区分，见下）。 */
    function recv(sock: SockHandle, buf: ArrayBuffer, flags?: number): number;
    /** setsockopt(sock, level, optname, optval, optlen) — winsock 原形薄封装。
     *  optval 是"指针 number"（来自 ffi 分配的缓冲 .ptr，调用方保活），optlen 为字节数。
     *  int 选项（SO_REUSEADDR/SO_BROADCAST/IP_MULTICAST_TTL/…）与结构体选项
     *  （struct ip_mreq，IP_ADD_MEMBERSHIP/IP_DROP_MEMBERSHIP）都由调用方自拼缓冲，
     *  C 层只转发指针+长度。返回 setsockopt 原值（0/-1）。 */
    function setsockopt(sock: SockHandle, level: number, optname: number, optval: number, optlen: number): number;
    /** sendto(sock, buf, flags, addrPtr, addrLen) — winsock 原形薄封装。buf 零拷贝，flags 必填（一般显式传 0）。
     *  addrPtr/addrLen 是拼好的 sockaddr 指针+长度（v4 16B/v6 28B）。
     *  返回实际送出字节数；非阻塞暂无路由返回 0（等下次 FD_WRITE 重试）；真错误返回 -1。 */
    function sendto(sock: SockHandle, buf: ArrayBuffer, flags: number, addrPtr: SockAddrPtr, addrLen: number): number;
    /** recvfrom(sock, buf, flags, fromPtr, fromLenPtr) — winsock 原形薄封装。
     *  fromPtr 是调用方分配的 sockaddr_storage 出参（≥128B，U8.alloc(128).ptr），
     *  fromLenPtr 指向 in/out 长度（入 128，U32.alloc(1).ptr）。
     *  返回 bytes：>0 实际接收 / 0 暂无数据（等下次 FD_READ 重试）/ -1 真错误。源地址由调用方解码。 */
    function recvfrom(sock: SockHandle, buf: ArrayBuffer, flags: number, fromPtr: Ptr<'u8'>, fromLenPtr: Ptr<'u32'>): number;
    /** last_error() — WSAGetLastError() 原值。thread-local，必须紧跟失败的 recv/send/connect 调用后读，
     *  中间不要夹别的 Winsock 调用。用于区分 WSAEWOULDBLOCK 与真错误，正常路径不需要。 */
    function last_error(): number;
    function closesocket(sock: SockHandle): void;
    function shutdown(sock: SockHandle, how: Shutdown): number;
    function set_on_event(sock: SockHandle, callback: (events: { lNetworkEvents: number; iErrorCode: number[] }) => void): void;
    function get_fd(sock: SockHandle): SockFd;
    function resolve(hostname: string): string | null;

}

declare module "wolfssl" {
    type WOLFSSL = number & { readonly __brand: unique symbol };
    type WOLFSSL_CTX = number & { readonly __brand: unique symbol };
    type WOLFSSL_METHOD = number & { readonly __brand: unique symbol };
    // 枚举唯一定义在 constants.ts（见 sock 块注释）。
    type VerifyMode = import('./constants').VerifyMode;
    type SniType = import('./constants').SniType;
    type FileType = import('./constants').FileType;

    function wolfSSL_library_init(): number;
    function wolfSSL_CTX_new(method: WOLFSSL_METHOD): WOLFSSL_CTX | null;
    function wolfSSL_CTX_free(ctx: WOLFSSL_CTX): void;
    function wolfSSL_CTX_set_verify(ctx: WOLFSSL_CTX, mode: VerifyMode): number;
    function wolfSSL_CTX_load_verify_locations(ctx: WOLFSSL_CTX, file: string, path?: string): number;
    function wolfSSL_check_domain_name(ssl: WOLFSSL, name: string): number;
    /** Add a PEM to the process-wide trusted CA store (fixed capacity).
     *  Returns the new entry count (1..8), or -1 on empty PEM / full store;
     *  the caller decides whether -1 is fatal. Entries are applied by
     *  loadTrustedCerts() at handshake setup time, not retroactively. */
    function addTrustedCA(pem: string): number;
    /** Load the OS CA store plus every entry of the trusted CA store into ctx.
     *  Returns how many store entries were loaded. */
    function loadTrustedCerts(ctx: WOLFSSL_CTX): number;
    function wolfSSL_CTX_use_certificate_file(ctx: WOLFSSL_CTX, file: string, format?: FileType): number;
    function wolfSSL_CTX_use_PrivateKey_file(ctx: WOLFSSL_CTX, file: string, format?: FileType): number;

    function wolfSSL_new(ctx: WOLFSSL_CTX): WOLFSSL | null;
    function wolfSSL_free(ssl: WOLFSSL): void;
    function wolfSSL_set_fd(ssl: WOLFSSL, fd: import("sock").SockFd): number;
    function wolfSSL_connect(ssl: WOLFSSL): number;
    function wolfSSL_shutdown(ssl: WOLFSSL): number;
    function wolfSSL_write(ssl: WOLFSSL, buf: ArrayBuffer): number;
    /** 读入 buf（大小取 buf.byteLength），返回 wolfSSL 原始返回值：
     *  >0=字节数（数据在 buf[0..ret)），0=对端正常关闭，<0=错误；
     *  语义用 wolfSSL_get_error(ssl, ret) 区分（2=WANT_READ 暂无数据，6=ZERO_RETURN 关闭） */
    function wolfSSL_read(ssl: WOLFSSL, buf: ArrayBuffer): number;
    function wolfSSL_get_error(ssl: WOLFSSL, ret: number): number;
    function wolfSSL_UseSNI(ssl: WOLFSSL, type: SniType, name: string, len?: number): number;

    function wolfSSLv23_client_method(): WOLFSSL_METHOD;
    function wolfTLSv1_2_client_method(): WOLFSSL_METHOD;
    /** 此 wolfSSL 构建禁用 TLSv1.3：返回 0（无 method 指针），调用方自行判定 */
    function wolfTLSv1_3_client_method(): WOLFSSL_METHOD | 0;

}

declare module "gui" {
    /** 与 ffi 的 Ptr<"N"> 结构同型（ptrBrand string 键，见 lib/ffi/ctype.ts）——各句柄可在
     *  gui 模块与 FFI 绑定两体系间互认直传（原 unique symbol 键只有 HWND 打通） */
    type HWND = number & { readonly ptrBrand: "HWND" };
    type HMENU = number & { readonly ptrBrand: "HMENU" };
    // 枚举唯一定义在 constants.ts（真实 .ts，tsc/esbuild 均内联）；本模块不再转出枚举
    // 别名与 RECT 等结构类型——Win32 直通请走 lib/windows（含常量与结构定义）

    function RegisterClass(className: string, wndProc?: (hwnd: HWND, msg: number, wParam: number, lParam: number) => number): number;
    function CreateWindow(className: string, title: string, style: number, x: number, y: number, width: number, height: number, parent: HWND | null, menu: HMENU | null): HWND | null;
    // 销毁窗口及其所有子窗口，自动清理 WNDPROC 和 JS 引用
    function DestroyWindow(hwnd: HWND): boolean;
    function SetWindowProc(hwnd: HWND, wndProc: (hwnd: HWND, msg: number, wParam: number, lParam: number) => number): void;
    function DefWindowProc(hwnd: HWND, msg: number, wParam: number, lParam: number): number;
    /** 重载签名由 lib/msg-registry.ts 的 QuickWinMsgRegistry 同源导出：每个已知/注册
     *  消息一条签名（msg 值域收窄），未注册消息 TS2769。运行时实现不变（js_SendMessage）。 */
    const SendMessage: import('./lib/msg-registry').SendMessageCall;
    function UnsetWindowProc(hwnd: HWND): boolean;























}

declare module "ffi" {
    /** 指针品牌唯一定义在 lib/ffi/ctype.ts（此处只转发，不手抄结构）——本模块返回的
     *  句柄 / 地址即对应 C 侧指针位，空值形态同 FFI 层：NULL（0），不是 JS null。 */
    type Ptr<N extends string> = import('./lib/ffi/ctype').Ptr<N>;
    type MaybePtr<N extends string> = import('./lib/ffi/ctype').MaybePtr<N>;
    type HMODULE = Ptr<"HMODULE">;

    function ffiCall(func: number, argFrame: ArrayBuffer, retBuf: ArrayBuffer, retIsFp: 0 | 1): void;
    function bufferPtr(buf: ArrayBuffer): number;
    function readByte(ptr: number): number;
    function readBytes(ptr: number, len: number): ArrayBuffer;
    /** 按地址读一个指针宽的字（有符号，负值保真）——vtable 派发的读取侧。addr 为 0 抛
     *  RangeError。与 readBytes 的区别是不分配：后者每次新建 ArrayBuffer。
     *  泛型：品牌为嵌套指针形（`<${N}>ptr`，指向 N* 的槽）时返回降一层品牌 `Ptr<N>`
     *  （`readPtr(Ptr<'<HWND>ptr'>)` → `Ptr<'HWND'>`）；其余返回裸 number（向后兼容）。 */
    function readPtr<P extends string = ''>(ptr: number | Ptr<P>): P extends `<${infer N}>ptr` ? Ptr<N> : number;
    function writeByte(ptr: number, value: number): void;
    function closureNew(argBytes: number, retKind: number, wrapper: (frame: ArrayBuffer, retBuf: ArrayBuffer) => void): number;
    function closureFree(ptr: number): void;
    /** LoadLibraryW 直映：FFI 自举入口（ffi 自身没有 dlopen，取符号必先装载），
     *  成功为模块句柄 <HMODULE>ptr（HINSTANCE 语义），失败为空指针（0）；按真值收窄。 */
    function LoadLibrary(libName: string): MaybePtr<"HMODULE">;
    /** GetProcAddress 直映：成功为函数地址 <FARPROC>ptr，失败为空指针（0）。 */
    function GetProcAddress(hModule: HMODULE, procName: string): MaybePtr<"FARPROC">;
}



interface HttpCache {
    readMeta(url: string): string | null;
    readBody(url: string): ArrayBuffer | null;
    /** 写缓存条目：传 body 时同时写 meta 与 body；省略 body 时只更新 meta。 */
    write(url: string, ini: string, body?: string | ArrayBuffer): void;
    cacheKey(url: string): string;
    /** 缓存目录，可读写；赋值空串恢复默认（exe 同级 `_cache`）。 */
    dir: string;
}

declare var __httpCache__: HttpCache;

declare module "brotli" {
    function decompress(data: ArrayBufferLike): ArrayBuffer;
}

