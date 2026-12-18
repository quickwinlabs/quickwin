import * as std from 'std'
import { Tester } from './test_helper.js'
import { remove } from '../lib/fs.js'

// FILE.seek/tell 在 Windows 用 64 位偏移（_fseeki64/_ftelli64）。
// 32 位 fseek/ftell 的 offset 是 long，>2GB 会截断溢出而失败（EINVAL）；
// 这里 seek 到 3GB（超 EOF，未写之前不分配空间），tell 读回验证真 64 位。
export const suite = {
    name: 'seek64',
    run: (t: Tester) => {
        const GB = 1024 * 1024 * 1024
        const target = 3 * GB   // 3221225472 > 2^31-1，long 装不下
        const name = `qw_seek64_${Date.now()}.bin`

        const f = std.open(name, 'w+')
        if (!f) {
            t.check('std.open returns FILE', true, false)
            return
        }
        const ret = f.seek(target, std.SEEK_SET)
        t.check('FILE.seek(3GB) returns 0', 0, ret)
        const pos = f.tell()
        t.check('FILE.tell() returns 3GB', target, pos)
        f.close()
        remove(name)
    },
}
