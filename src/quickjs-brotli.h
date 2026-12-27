#ifndef QUICKJS_BROTLI_H
#define QUICKJS_BROTLI_H

#include "quickjs.h"

JSModuleDef *js_init_module_brotli(JSContext *ctx);

/* 解压内嵌的 Brotli 静态字典并注入解码器；须在任何解压（含内嵌 QWBR 脚本）
 * 之前调用一次。返回 0 成功，-1 失败。 */
int js_brotli_init_dictionary(void);

int JS_BrotliDecompress(const uint8_t *src, size_t src_len,
                        uint8_t **out, size_t *out_len);

#endif
