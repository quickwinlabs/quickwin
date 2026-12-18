import * as std from 'std'
import { Tester } from './test_helper.js'

// Windows 下环境变量按宽字符存储，这里验证 std.getenv/setenv/getenviron
// 走 UTF-8 编解码后，中文（非 ASCII）值能无损往返。
const NAME = 'QWIN_TEST_UTF8'
const CNAME = 'QWIN_中文变量'
const VALUE = '中文路径\\测试_文件夹'

export const suite = {
    run(t: Tester) {
        t.section('getenv / setenv / getenviron：UTF-8 中文往返')

        std.unsetenv(NAME)
        t.check('未设置 → undefined', undefined, std.getenv(NAME))

        std.setenv(NAME, VALUE)
        t.check('getenv 读回中文', VALUE, std.getenv(NAME))
        t.check('getenviron 读回中文', VALUE, std.getenviron()[NAME])

        // 变量名本身也可以是非 ASCII
        std.unsetenv(CNAME)
        std.setenv(CNAME, VALUE)
        t.check('中文变量名 getenv', VALUE, std.getenv(CNAME))
        t.check('中文变量名 getenviron', VALUE, std.getenviron()[CNAME])
        std.unsetenv(CNAME)

        // 已设置但值为空串：必须返回 ""，不能误判为不存在
        std.setenv(NAME, '')
        t.check('空值 getenv 返回空串', '', std.getenv(NAME))
        t.check('空值 getenviron 返回空串', '', std.getenviron()[NAME])

        // ASCII 回归：普通变量仍正常，且没有替换字符
        const path = std.getenv('PATH')
        t.checkTrue('PATH 存在', typeof path === 'string' && path.length > 0)
        t.checkTrue('PATH 无替换字符', typeof path === 'string' && path.indexOf('\uFFFD') < 0)

        std.unsetenv(NAME)
        t.check('unsetenv 后 → undefined', undefined, std.getenv(NAME))
        t.check('unsetenv 后 getenviron 无此键', undefined, std.getenviron()[NAME])
    },
}
