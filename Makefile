CROSS ?= 0
# arch 标签：与 os.arch 一致；cc32 子 make 会传 ARCH_TAG=ia32
ARCH_TAG ?= x64
# NO_WASM 须在 VARIANT/OBJ_DIR 之前定义（命令行 NO_WASM=1 仍可覆盖）
NO_WASM ?= 0
# 构建变体：arch × native/cross，避免本机 gcc 与交叉编译同 arch 互踩
VARIANT = $(ARCH_TAG)-$(if $(filter 1,$(CROSS)),cross,native)
ifeq ($(CROSS),1)
  CC64  = x86_64-w64-mingw32-gcc
  CC32  = i686-w64-mingw32-gcc
  CXX64 = x86_64-w64-mingw32-g++
  CXX32 = i686-w64-mingw32-g++
  WRES64 = x86_64-w64-mingw32-windres
  WRES32 = i686-w64-mingw32-windres
  SYSROOT64 = /usr/x86_64-w64-mingw32
  SYSROOT32 = /usr/i686-w64-mingw32
  LIBBROTLIDEC = $(BROTLI_LIB)
  LIBBROTLICOMMON = $(BROTLI_COMMON_LIB)
else
  CC64  = gcc
  CC32  = gcc
  CXX64 = g++
  CXX32 = g++
  WRES64 = windres
  WRES32 = windres
  SYSROOT64 = C:/msys64/ucrt64
  SYSROOT32 = C:/msys64/mingw32
  LIBBROTLIDEC = -lbrotlidec
  LIBBROTLICOMMON = -lbrotlicommon
endif

# objcopy 按目标架构把二进制转成 PE 目标文件（符号 _binary_*_start/_end）
ifeq ($(ARCH_TAG),ia32)
  OBJCOPY_FMT = pe-i386
  OBJCOPY_BFD = i386
else
  OBJCOPY_FMT = pe-x86-64
  OBJCOPY_BFD = i386:x86-64
endif

CC = $(CC64)
CXX = $(CXX64)
WINDRES = $(WRES64)
# objcopy：交叉构建从 $(CC) 推前缀；本机构建（CROSS=0）直接用 PATH 里的 objcopy
ifeq ($(CROSS),1)
OBJCOPY = $(patsubst %-gcc,%-objcopy,$(CC))
else
OBJCOPY = objcopy
endif
MSYS2_PREFIX ?= $(SYSROOT64)

# flavor: fast（默认，开发快编）| small（发行，-Os+LTO 小体积）| debug（排错）
BUILD ?= fast
BUILD_DIR = _build

ifeq ($(BUILD), debug)
    CFLAGS = -I./deps/quickjs -I$(MSYS2_PREFIX)/include -g -O0 -DDEBUG
else ifeq ($(BUILD), small)
    # release：-Os+LTO，去掉 unwind 表（省 x86 .eh_frame / x64 .xdata；纯 C 无栈回溯需求）
    CFLAGS = -I./deps/quickjs -I$(MSYS2_PREFIX)/include -DNDEBUG \
             -Os -flto -fdata-sections -ffunction-sections \
             -fno-asynchronous-unwind-tables -fno-unwind-tables
else
    CFLAGS = -I./deps/quickjs -I$(MSYS2_PREFIX)/include -DNDEBUG \
             -fdata-sections -ffunction-sections
endif

CFLAGS += -D_WIN32_WINNT=0x0501
CFLAGS += -Ideps
CFLAGS += -I$(BUILD_DIR)
# 泄漏/GC 统计仅开发构建保留，release 不编进 exe
ifneq ($(BUILD),small)
CFLAGS += -DDUMP_GC -DDUMP_LEAKS
endif
CFLAGS += -Wall -Wextra

WAMR_DIR = deps/wamr
WAMR_CORE = $(WAMR_DIR)/core/iwasm
WAMR_TARGET ?= X86_64
WAMR_INC = -I$(WAMR_CORE)/include
WAMR_INC += -I$(WAMR_DIR)/core/shared/platform/windows
WAMR_INC += -I$(WAMR_DIR)/core/iwasm/interpreter
WAMR_INC += -I$(WAMR_DIR)/core/iwasm/common
WAMR_INC += -I$(WAMR_DIR)/core/shared/utils
WAMR_INC += -I$(WAMR_DIR)/core/shared/platform/include
WAMR_DEFS = \
    -DWASM_ENABLE_FAST_INTERP=1 \
    -DWASM_ENABLE_BULK_MEMORY=1 \
    -DWASM_ENABLE_BULK_MEMORY_OPT=1 \
    -DWASM_ENABLE_SHRUNK_MEMORY=1 \
    -DWASM_ENABLE_SHARED_MEMORY=0 \
    -DWASM_ENABLE_MULTI_MODULE=0 \
    -DWASM_ENABLE_MINI_LOADER=0 \
    -DWASM_ENABLE_EXTENDED_CONST_EXPR=0 \
    -DWASM_ENABLE_CALL_INDIRECT_OVERLONG=0 \
    -DWASM_DISABLE_HW_BOUND_CHECK=1 \
    -DWASM_DISABLE_STACK_HW_BOUND_CHECK=1 \
    -DWASM_ENABLE_QUICK_AOT_ENTRY=0 \
    -DWASM_ENABLE_AOT_INTRINSICS=0 \
    -DWASM_ENABLE_TAGS=0 \
    -DWASM_ENABLE_EXCE_HANDLING=0

# 所有中间产物（含 deps 静态库 + cmake build 目录）按 VARIANT 收进 _build/
DEPS_BUILD = $(BUILD_DIR)/deps/$(VARIANT)
DEPS_LIB = $(BUILD_DIR)/deps/$(VARIANT)

WAMR_BUILD_DIR = $(DEPS_BUILD)/wamr-build
WAMR_LIB = $(DEPS_LIB)/libiwasm.a

WOLFSSL_DIR = deps/wolfssl
WOLFSSL_INC = -I$(WOLFSSL_DIR) -I$(WOLFSSL_BUILD_DIR)
WOLFSSL_BUILD_DIR = $(DEPS_BUILD)/wolfssl-build
WOLFSSL_LIB_STATIC = $(DEPS_LIB)/libwolfssl.a
WOLFSSL_LIB ?= $(WOLFSSL_LIB_STATIC)

CROSS_HOST = $(patsubst %-gcc,%,$(CC))

BROTLI_DIR = deps/brotli
BROTLI_BUILD_DIR = $(DEPS_BUILD)/brotli-build
BROTLI_LIB = $(DEPS_LIB)/libbrotlidec.a
BROTLI_COMMON_LIB = $(DEPS_LIB)/libbrotlicommon.a
# 静态字典以「不含字典的 brotli 流」内嵌（约 51KB vs 122KB 明文），
# 启动时解压注入；配 -DBROTLI_EXTERNAL_DICTIONARY_DATA 编 brotli。
BROTLI_DICT_BR = $(BROTLI_DIR)/c/common/dictionary.bin.br

ifeq ($(CROSS),1)
CROSS_BUILD_LIBS = $(BROTLI_LIB) $(BROTLI_COMMON_LIB)
else
CROSS_BUILD_LIBS =
endif

WAT_SRCS = $(wildcard test/*.wat)
WASM_OBJS = $(WAT_SRCS:test/%.wat=$(BUILD_DIR)/test/%.wasm)

ifeq ($(NO_WASM), 1)
    CFLAGS += -DNO_WASM
else
    CFLAGS += $(WAMR_INC)
    CFLAGS += $(WAMR_DEFS)
endif
CFLAGS += $(WOLFSSL_INC)
CFLAGS += -I$(BROTLI_DIR)/c/include
CFLAGS += -I$(BROTLI_DIR)/c/common

LDFLAGS = -L$(MSYS2_PREFIX)/lib -static
ifneq ($(BUILD), debug)
  ifeq ($(BUILD), small)
    LDFLAGS += -flto
  endif
  # 链接期 strip（-s）+ 时间戳归零：post-link `strip` 会把 PE TimeDateStamp
  # 写成当前时间，令 --no-insert-timestamp 失效；挪进链接器后同一源码可产出字节一致的 exe。
  LDFLAGS += -Wl,--gc-sections -mwindows -Wl,-s -Wl,--no-insert-timestamp
endif
LIBS = $(LIBBROTLIDEC) $(LIBBROTLICOMMON) $(WOLFSSL_LIB) -lws2_32 -lbcrypt -lcrypt32 -lm -luser32 -lgdi32 -lcomctl32 -lntdll -lshell32 -lwininet

TARGET_NAME ?= qwin.exe
TARGET = $(BUILD_DIR)/$(TARGET_NAME)
TARGET_NAME_32 ?= qwin-x86.exe
TARGET_NOWASM ?= qwin-nowasm.exe
TARGET_NOWASM_32 ?= qwin-nowasm-x86.exe
NPM_PKG_DIR = dist/quickwin
TYPES_DIR = $(BUILD_DIR)/types
# nowasm 与 wasm 的 CFLAGS 不同（-DNO_WASM），.o 必须分目录，
# 否则 cc64 先编出的 main.o 仍引用 js_init_module_wamr，nowasm 链接必挂。
# BUILD flavor 同样改 CFLAGS（-Os/-flto、-g/-O0/-DDEBUG），而 .o 规则只看源文件
# 时间戳——不分目录时换 flavor 会静默复用旧 .o，发行版就可能不是 LTO 构建。
# deps（wolfssl/brotli/ffi）不依赖 NO_WASM 与 BUILD，继续共享 VARIANT 目录。
OBJ_DIR = $(BUILD_DIR)/obj/$(VARIANT)-$(BUILD)$(if $(filter 1,$(NO_WASM)),-nowasm)
QUICKJS_LIB = $(OBJ_DIR)/libquickjs.a
BROTLI_DICT_OBJ = $(OBJ_DIR)/brotli-dict.o
VERSION_H = $(BUILD_DIR)/version.h

SRCS = $(addprefix src/, \
       main.c \
       quickjs-gui.c \
       quickjs-ffi.c \
       quickjs-ffi-closure.c \
       quickjs-brotli.c \
       quickjs-sock.c \
       quickjs-wolfssl.c \
       quickjs-http.c \
       quickjs-libc.c)


ifeq ($(NO_WASM), 0)
SRCS += src/quickjs-wamr.c
endif

# 内建 FFI 调用器 + 闭包派发器的汇编，按架构二选一。
# 与 SRCS 分开是因为 DEPS 只对 .c 生成依赖文件（见下），.S 不参与。
ASM_SRCS =
ifeq ($(ARCH_TAG),ia32)
ASM_SRCS += src/quickjs-ffi-call-ia32.S src/quickjs-ffi-closure-ia32.S
endif
ifeq ($(ARCH_TAG),x64)
ASM_SRCS += src/quickjs-ffi-call-win64.S src/quickjs-ffi-closure-win64.S
endif

OBJS = $(SRCS:%.c=$(OBJ_DIR)/%.o) $(ASM_SRCS:%.S=$(OBJ_DIR)/%.o) $(OBJ_DIR)/app.o
DEPS = $(SRCS:%.c=$(OBJ_DIR)/%.d)

.PHONY: cc64 cc32 cc64-nowasm cc32-nowasm apply-submodule-patches \
        gen-const wamr wasm js test npm-pkg execd info help clean distclean

.DEFAULT_GOAL := cc64

apply-submodule-patches:
	@sh patches/apply-submodule-patches.sh

# 交叉构建公共模板：$(1)=target 名  $(2)=产物 exe（子 make goal）  $(3)=子 make 变量
# 中间产物按 VARIANT 隔离，无需在切换 arch 前 rm 全量对象。
# 注意 $$(MAKE) 双美元号：避免 eval 提前展开，保留 $(MAKE) 供 -n 递归/jobserver 识别
define cross_build
$(1): apply-submodule-patches
	@$$(MAKE) CROSS=1 $(3) $(2)
endef

$(eval $(call cross_build,cc64,$(BUILD_DIR)/$(TARGET_NAME),ARCH_TAG=x64))
$(eval $(call cross_build,cc32,$(BUILD_DIR)/$(TARGET_NAME_32),ARCH_TAG=ia32 CC=i686-w64-mingw32-gcc CXX=i686-w64-mingw32-g++ WINDRES=i686-w64-mingw32-windres MSYS2_PREFIX=/usr/i686-w64-mingw32 WAMR_TARGET=X86_32 TARGET_NAME=$(TARGET_NAME_32)))
$(eval $(call cross_build,cc64-nowasm,$(BUILD_DIR)/$(TARGET_NOWASM),ARCH_TAG=x64 TARGET_NAME=$(TARGET_NOWASM) NO_WASM=1))
$(eval $(call cross_build,cc32-nowasm,$(BUILD_DIR)/$(TARGET_NOWASM_32),ARCH_TAG=ia32 CC=i686-w64-mingw32-gcc CXX=i686-w64-mingw32-g++ WINDRES=i686-w64-mingw32-windres MSYS2_PREFIX=/usr/i686-w64-mingw32 WAMR_TARGET=X86_32 TARGET_NAME=$(TARGET_NOWASM_32) NO_WASM=1))

QJ_DEFINES = -D_GNU_SOURCE -DCONFIG_WIN32 -DCONFIG_VERSION=\"2025-09-13\"

# 必须声明源文件依赖：无前置条件时归档永不重编，子模块 patch 后的新代码不会进 exe
# （曾因 9/23 的归档缺 quickjs.c 里的 base64 补丁，导致 data: URL 的 new Worker() 全挂）。
QJ_SRCS = deps/quickjs/quickjs.c deps/quickjs/dtoa.c deps/quickjs/libregexp.c \
          deps/quickjs/libunicode.c deps/quickjs/cutils.c deps/quickjs/quickjs-libc.c
QJ_HDRS = $(patsubst %.c,%.h,$(QJ_SRCS)) \
          deps/quickjs/quickjs-atom.h deps/quickjs/quickjs-opcode.h \
          deps/quickjs/libregexp-opcode.h deps/quickjs/libunicode-table.h

$(QUICKJS_LIB): $(QJ_SRCS) $(QJ_HDRS)
	@echo "Building QuickJS library..."
	mkdir -p $(OBJ_DIR)/quickjs
	$(CC) $(CFLAGS) $(QJ_DEFINES) -c -o $(OBJ_DIR)/quickjs/quickjs.nolto.o deps/quickjs/quickjs.c
	$(CC) $(CFLAGS) $(QJ_DEFINES) -c -o $(OBJ_DIR)/quickjs/dtoa.nolto.o deps/quickjs/dtoa.c
	$(CC) $(CFLAGS) $(QJ_DEFINES) -c -o $(OBJ_DIR)/quickjs/libregexp.nolto.o deps/quickjs/libregexp.c
	$(CC) $(CFLAGS) $(QJ_DEFINES) -c -o $(OBJ_DIR)/quickjs/libunicode.nolto.o deps/quickjs/libunicode.c
	$(CC) $(CFLAGS) $(QJ_DEFINES) -c -o $(OBJ_DIR)/quickjs/cutils.nolto.o deps/quickjs/cutils.c
	$(CC) $(CFLAGS) $(QJ_DEFINES) -c -o $(OBJ_DIR)/quickjs/quickjs-libc.nolto.o deps/quickjs/quickjs-libc.c
	ar rcs $@ $(OBJ_DIR)/quickjs/*.nolto.o
	@echo "QuickJS library built"

ifeq ($(NO_WASM), 1)
WAMR_LINK =
else
WAMR_LINK = $(WAMR_LIB)
endif

$(TARGET): $(OBJS) $(BROTLI_DICT_OBJ) $(QUICKJS_LIB) $(WAMR_LINK) $(WOLFSSL_LIB_STATIC) $(CROSS_BUILD_LIBS)
	@echo "Linking $@..."
	mkdir -p $(BUILD_DIR)
	$(CC) -o $@ $(OBJS) $(BROTLI_DICT_OBJ) $(QUICKJS_LIB) $(WAMR_LINK) $(LDFLAGS) $(LIBS)
	@echo "Build complete: $@"

$(OBJ_DIR)/%.o: %.c | $(WOLFSSL_LIB_STATIC) $(CROSS_BUILD_LIBS)
	@echo "Compiling $<..."
	mkdir -p $(dir $@)
	$(CC) $(CFLAGS) -c -o $@ $<

# 汇编桩。走 gcc 驱动以便复用 $(CFLAGS) 的 include/defines；
# 必须用大写 .S（.s 不做预处理）。
$(OBJ_DIR)/%.o: %.S
	@echo "Assembling $<..."
	mkdir -p $(dir $@)
	$(CC) $(CFLAGS) -c -o $@ $<

# version.h is generated from package.json so package.json is the single source of truth;
# src/quickjs-libc.c includes it (via -I$(BUILD_DIR)), explicit dep ensures rebuild on change
$(VERSION_H): package.json
	@echo "Generating version.h"
	@mkdir -p $(BUILD_DIR)
	@VER=$$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' package.json | head -1); \
	printf '#pragma once\n\n#define QUICKWIN_VERSION "%s"\n#define QUICKWIN_USER_AGENT "QuickWin/" QUICKWIN_VERSION\n' "$$VER" > $@

$(OBJ_DIR)/src/quickjs-libc.o: $(VERSION_H)

$(OBJ_DIR)/%.d: %.c
	@mkdir -p $(dir $@)
	$(CC) $(CFLAGS) -MM -MT '$(OBJ_DIR)/$*.o' $< > $@

# 把内嵌的字典流转成只读 .rdata 目标文件。
# 源文件来自 brotli 子模块，可能尚未 init（与 brotli 库规则同样自愈）；
# 用 wildcard 作前置条件，缺失时也不至于让 make 直接报 "No rule to make target"。
# 符号名取输入 basename，故先拷到对象目录再 cd 进去，保证是 _binary_brotli_dict_br_*
$(BROTLI_DICT_OBJ): $(wildcard $(BROTLI_DICT_BR))
	@echo "Embedding brotli dictionary blob..."
	@if [ ! -f "$(BROTLI_DICT_BR)" ]; then git submodule update --init --depth 1 $(BROTLI_DIR); fi
	@mkdir -p $(dir $@)
	cp $(BROTLI_DICT_BR) $(dir $@)brotli-dict.br
	cd $(dir $@) && $(OBJCOPY) -I binary -O $(OBJCOPY_FMT) -B $(OBJCOPY_BFD) \
		--rename-section .data=.rdata,alloc,load,readonly,data,contents \
		brotli-dict.br $(notdir $@)

$(OBJ_DIR)/app.o: src/app.rc src/app.manifest
	@echo "Compiling resource $<..."
	mkdir -p $(dir $@)
	$(WINDRES) -I src $< -o $@

# 依赖文件仅在交叉构建子 make（CROSS=1）时引入：
# 顶层 CROSS=0 的 goal（cc64/gen-const/...）不应在 x64-native 下生成 .d
ifeq ($(CROSS),1)
ifeq ($(MAKECMDGOALS),)
-include $(DEPS)
else
BUILD_GOALS := $(filter-out js wasm npm-pkg info help clean distclean gen-const wamr apply-submodule-patches $(BUILD_DIR)/gen_const.exe, $(MAKECMDGOALS))
ifneq ($(BUILD_GOALS),)
-include $(DEPS)
endif
endif
endif

clean:
	@echo "Cleaning..."
	rm -rf $(BUILD_DIR)
	@echo "Clean complete (all intermediates live under $(BUILD_DIR)/)"

distclean: clean


# 交叉编译 gen_const.exe（Windows PE）；在 VM 里跑该 exe 重生成 constants.ts：
#   POST /exec {"cmd":"Z:\\quickwin\\gen_const.exe > Z:\\quickwin\\constants.ts"}（_build = SMB 共享）
# 拷回仓库根即可：EnumMap 预填段在同一份输出里，无需后处理
# 固定 mingw + 子 make CROSS=1/x64-cross：Linux 顶层 CC=gcc 无 winsock2.h，
# 且 native wolfssl 不能配 -DCMAKE_SYSTEM_NAME=Windows；只需 options.h，不链 .a
GEN_CONST_CC ?= x86_64-w64-mingw32-gcc

gen-const:
	@$(MAKE) CROSS=1 ARCH_TAG=x64 $(BUILD_DIR)/gen_const.exe

$(BUILD_DIR)/gen_const.exe: tools/gen_const.c $(WOLFSSL_LIB_STATIC)
	@mkdir -p $(BUILD_DIR)
	$(GEN_CONST_CC) $(WOLFSSL_INC) -o $@ $<

WAMR_CMAKE_OPTS = \
	-DWAMR_BUILD_PLATFORM=windows \
	-DWAMR_BUILD_INTERP=1 \
	-DWAMR_BUILD_FAST_INTERP=1 \
	-DWAMR_BUILD_AOT=0 \
	-DWAMR_BUILD_JIT=0 \
	-DWAMR_BUILD_LIBC_BUILTIN=1 \
	-DWAMR_BUILD_LIBC_WASI=0 \
	-DWAMR_BUILD_MULTI_MODULE=0 \
	-DWAMR_BUILD_THREAD_MGR=0 \
	-DWAMR_BUILD_REF_TYPES=0 \
	-DWAMR_BUILD_GC=0 \
	-DWAMR_BUILD_SIMD=0 \
	-DWAMR_BUILD_LOG=0 \
	-DWAMR_DISABLE_HW_BOUND_CHECK=1 \
	-DWAMR_BUILD_INVOKE_NATIVE_GENERAL=1 \
	-DWAMR_BUILD_EXCE_HANDLING=0 \
	-DCMAKE_BUILD_TYPE=Release \
	-DCMAKE_C_FLAGS="-D_SSIZE_T_DEFINED -flto -ffunction-sections -fdata-sections -fno-asynchronous-unwind-tables -fno-unwind-tables" \
	-DCMAKE_C_FLAGS_RELEASE="-Os -DNDEBUG" \
	-DCMAKE_CXX_FLAGS="-D_SSIZE_T_DEFINED -flto -fno-asynchronous-unwind-tables -fno-unwind-tables" \
	-DCMAKE_CXX_FLAGS_RELEASE="-Os -DNDEBUG"

$(WAMR_LIB):
	@echo "Building WAMR ($(VARIANT))..."
	@if [ ! -d "$(WAMR_DIR)" ]; then \
		echo "Error: $(WAMR_DIR) directory not found. Run: git submodule update --init"; \
		exit 1; \
	fi
	@sh patches/apply-submodule-patches.sh
	@mkdir -p $(WAMR_BUILD_DIR) $(DEPS_LIB)
	cmake -B $(WAMR_BUILD_DIR) -S $(WAMR_DIR) $(WAMR_CMAKE_OPTS) \
		-DWAMR_BUILD_TARGET=$(WAMR_TARGET) \
		-DCMAKE_C_COMPILER=$(CC) \
		-DCMAKE_CXX_COMPILER=$(CXX)
	cmake --build $(WAMR_BUILD_DIR) --config Release
	cp $(WAMR_BUILD_DIR)/libiwasm.a $(WAMR_LIB)
	@echo "WAMR build complete: $(WAMR_LIB)"

wamr: $(WAMR_LIB)

WOLFSSL_CMAKE_OPTS = \
	-DCMAKE_SYSTEM_NAME=Windows \
	-DCMAKE_BUILD_TYPE=Release \
	-DCMAKE_C_FLAGS_RELEASE="-Os" \
	-DCMAKE_C_FLAGS="-DSP_INT_BITS=4096 -flto -ffunction-sections -fdata-sections -fno-asynchronous-unwind-tables -fno-unwind-tables" \
	-DBUILD_SHARED_LIBS=OFF \
	-DWOLFSSL_TLS13=OFF \
	-DWOLFSSL_MLKEM=OFF \
	-DWOLFSSL_PQC_HYBRIDS=OFF \
	-DWOLFSSL_CHACHA=OFF \
	-DWOLFSSL_POLY1305=OFF \
	-DWOLFSSL_CURVE25519=OFF \
	-DWOLFSSL_ED25519=OFF \
	-DWOLFSSL_CURVE448=OFF \
	-DWOLFSSL_ED448=OFF \
	-DWOLFSSL_DH=OFF \
	-DWOLFSSL_OLD_TLS=OFF \
	-DWOLFSSL_SHA3=OFF \
	-DWOLFSSL_SHAKE128=OFF \
	-DWOLFSSL_SHAKE256=OFF \
	-DWOLFSSL_SHA224=OFF \
	-DWOLFSSL_SHA512=OFF \
	-DWOLFSSL_SESSION_TICKET=OFF \
	-DWOLFSSL_HARDEN=OFF \
	-DWOLFSSL_HKDF=OFF \
	-DWOLFSSL_EXAMPLES=OFF \
	-DWOLFSSL_CRYPT_TESTS=OFF \
	-DWOLFSSL_PKCS12=OFF \
	-DWOLFSSL_DH_DEFAULT_PARAMS=OFF \
	-DWOLFSSL_SNI=ON \
	-DWOLFSSL_TLSX=ON \
	-DWOLFSSL_BASE64_ENCODE=ON \
	-DWOLFSSL_SUPPORTED_CURVES=ON \
	-DNO_INT128=ON

$(WOLFSSL_LIB_STATIC):
	@echo "Building minimal wolfSSL ($(VARIANT))..."
	if [ ! -f "$(WOLFSSL_DIR)/README.md" ]; then git submodule update --init --depth 1 $(WOLFSSL_DIR); fi
	@sh patches/apply-submodule-patches.sh
	@mkdir -p $(WOLFSSL_BUILD_DIR) $(DEPS_LIB)
	cmake -B $(WOLFSSL_BUILD_DIR) -S $(WOLFSSL_DIR) $(WOLFSSL_CMAKE_OPTS) \
		-DCMAKE_C_COMPILER=$(CC)
	cmake --build $(WOLFSSL_BUILD_DIR) --config Release
	cp $(WOLFSSL_BUILD_DIR)/libwolfssl.a $(WOLFSSL_LIB_STATIC)
	@echo "Minimal wolfSSL build complete: $(WOLFSSL_LIB_STATIC)"

# cmake 会无条件编 brotlienc，但带 BROTLI_EXTERNAL_DICTIONARY_DATA 的编码器
# 依赖运行时先 BrotliSetDictionaryData；本工程只链 dec/common，不链 enc。
$(BROTLI_LIB) $(BROTLI_COMMON_LIB):
	@echo "Building brotli ($(VARIANT))..."
	@if [ ! -f "$(BROTLI_DIR)/README.md" ]; then git submodule update --init --depth 1 $(BROTLI_DIR); fi
	@mkdir -p $(BROTLI_BUILD_DIR) $(DEPS_LIB)
	cmake -B $(BROTLI_BUILD_DIR) -S $(BROTLI_DIR) \
		-DCMAKE_BUILD_TYPE=Release \
		-DCMAKE_C_COMPILER=$(CC) \
		-DCMAKE_SYSTEM_NAME=Windows \
		-DCMAKE_C_FLAGS="-DBROTLI_EXTERNAL_DICTIONARY_DATA=1 -flto -ffunction-sections -fdata-sections -fno-asynchronous-unwind-tables -fno-unwind-tables" \
		-DCMAKE_C_FLAGS_RELEASE="-Os -DNDEBUG" \
		-DBUILD_SHARED_LIBS=OFF \
		-DBROTLI_DISABLE_TESTS=ON \
		-DBROTLI_DISABLE_TOOLS=ON
	cmake --build $(BROTLI_BUILD_DIR) --config Release
	cp $(BROTLI_BUILD_DIR)/libbrotlidec.a $(BROTLI_LIB)
	cp $(BROTLI_BUILD_DIR)/libbrotlicommon.a $(BROTLI_COMMON_LIB)
	@echo "brotli build complete"

wasm: $(WASM_OBJS)

$(BUILD_DIR)/test/%.wasm: test/%.wat
	@echo "  $< -> $@"
	mkdir -p $(BUILD_DIR)/test
	wat2wasm $< -o $@

info:
	@echo "Build Configuration:"
	@echo "  CC        = $(CC)"
	@echo "  CFLAGS    = $(CFLAGS)"
	@echo "  LDFLAGS   = $(LDFLAGS)"
	@echo "  LIBS      = $(LIBS)"
	@echo "  TARGET    = $(TARGET)"
	@echo "  BUILD_DIR = $(BUILD_DIR)"
	@echo "  OBJ_DIR   = $(OBJ_DIR)"
	@echo "  DEPS_LIB  = $(DEPS_LIB)"
	@echo "  VARIANT   = $(VARIANT)"
	@echo "  BUILD     = $(BUILD)"
	@echo "  NO_WASM   = $(NO_WASM)"

js: wasm
	@echo "Compiling TypeScript files to JavaScript using tsc..."
	@npx tsc --project tsconfig.json
	@mkdir -p $(BUILD_DIR)/lib/vendor/web-streams && cp lib/vendor/web-streams/ponyfill.mjs $(BUILD_DIR)/lib/vendor/web-streams/
	@cp test/example.pdf $(BUILD_DIR)/test/
	@echo "Bundling entries with esbuild..."
	@node build.ts
	@echo "TypeScript compilation complete"

test: cc64 js wasm
	node --experimental-strip-types tools/serve_test.ts 18923 & SERVER_PID=$$!; $(TARGET) $(BUILD_DIR)/test/run.js $(TEST); rc=$$?; kill $$SERVER_PID 2>/dev/null; exit $$rc

npm-pkg: js wasm
	rm -rf $(NPM_PKG_DIR) $(TYPES_DIR)
	mkdir -p $(NPM_PKG_DIR)
	# 只发运行时：exe/main.js + lib + 声明 + docs/usage。test/ 与 examples/ 是仓库里的开发件
	# （examples 那 8 个 ~1MB 的 demo bundle 各自内联了一份 React），消费者用不到，
	# 留着只会让每次 npm install 多下 ~2.7MB。docs/ 其余是仓库内部件（QEMU 自动化测试、
	# 开发选项），只 docs/usage/ 面向消费者，随包发
	# quickwin 的 jsx-runtime（运行时 re-export react 的工厂）是手写 .js，tsc 不产；单独拷进 lib/
	cp lib/react-qw/jsx-runtime.js $(BUILD_DIR)/lib/react-qw/
	cp -r $(BUILD_DIR)/lib $(NPM_PKG_DIR)/
	# 类型面只发声明：lib 的实现源码（.ts/.tsx）不再进包——留着的话消费者的 tsc 会
	# 顺着 .js 找到同名 .ts 去检查我们的源码，他们的 strict/lib/依赖和我们不一致时报错
	# 全落在 node_modules 里，用户改不动（.tsx 组件当初就是这么漏的）
	npx tsc --project tsconfig.json --declaration --emitDeclarationOnly --outDir $(TYPES_DIR)
	cp -r $(TYPES_DIR)/lib/. $(NPM_PKG_DIR)/lib/
	# 手写声明不参与 emit，单独拷：react-qw/jsx.d.ts（<w> 元素类型）、vendor 的 ponyfill.d.mts
	find lib \( -name '*.d.ts' -o -name '*.d.mts' \) -exec cp --parents {} $(NPM_PKG_DIR)/ \;
	cp quickwin.d.ts constants.ts tsconfig.json package.json README.md README.en.md $(NPM_PKG_DIR)/
	mkdir -p $(NPM_PKG_DIR)/docs/usage
	cp -r docs/usage/. $(NPM_PKG_DIR)/docs/usage/
	@node scripts/changelog.ts $(NPM_PKG_DIR)/CHANGELOG.md
	cp $(BUILD_DIR)/$(TARGET_NAME) $(BUILD_DIR)/$(TARGET_NAME_32) $(BUILD_DIR)/$(TARGET_NOWASM) $(BUILD_DIR)/$(TARGET_NOWASM_32) $(NPM_PKG_DIR)/
	cp $(BUILD_DIR)/main.js $(NPM_PKG_DIR)/main.js
	@echo "npm package created at $(NPM_PKG_DIR)"

# 底座用 nowasm：execd.js import os/sock/std + gui/react-qw（GUI 日志窗），
# worker 只 import os/std/ffi，完全不依赖 WAMR —— 去掉 wasm 运行时可省 297KB(x86) / 262KB(x64)，BUILD=small 实测。
# 优先 32-bit nowasm（XP 可跑）；否则用已有的 64-bit nowasm（CI win7 只编 cc64-nowasm）。
# 两者都没有才递归 make cc32-nowasm（保持本地 clean 后 make execd 可用）。
execd: js
	@if [ ! -f $(BUILD_DIR)/$(TARGET_NOWASM_32) ] && [ ! -f $(BUILD_DIR)/$(TARGET_NOWASM) ]; then \
		$(MAKE) cc32-nowasm; \
	fi
	@if [ -f $(BUILD_DIR)/$(TARGET_NOWASM_32) ]; then \
		cp $(BUILD_DIR)/$(TARGET_NOWASM_32) $(BUILD_DIR)/execd.exe; \
	elif [ -f $(BUILD_DIR)/$(TARGET_NOWASM) ]; then \
		cp $(BUILD_DIR)/$(TARGET_NOWASM) $(BUILD_DIR)/execd.exe; \
	else \
		@echo "error: no nowasm base found, run: make cc32-nowasm or make cc64-nowasm"; exit 1; \
	fi
	node scripts/embed-js.mjs --exe $(BUILD_DIR)/execd.exe \
	  --js $(BUILD_DIR)/examples/execd/main.js --compress

help:
	@echo "Available targets:"
	@echo "  BUILD=fast(默认)|small|debug 可用于所有构建 target："
	@echo "  make cc64                     - cross x64, fast build -> $(BUILD_DIR)/$(TARGET_NAME)"
	@echo "  make cc64 BUILD=small         - cross x64, -Os+LTO release (CI/发布)"
	@echo "  make cc64 BUILD=debug         - cross x64, -g -O0 debug (不 strip)"
	@echo "  make cc32                     - cross ia32 -> $(BUILD_DIR)/$(TARGET_NAME_32)"
	@echo "  make cc64-nowasm / cc32-nowasm - 同上但无 WASM/WAMR"
	@echo "  中间产物全部在 $(BUILD_DIR)/ 下，按 arch 隔离："
	@echo "    $(BUILD_DIR)/obj/{x64,ia32}-{cross,native}-{fast,small,debug}[-nowasm]/   .o .d libquickjs.a"
	@echo "    $(BUILD_DIR)/deps/{x64,ia32}-{cross,native}/  静态库 + cmake build（nowasm 共享）"
	@echo "    切 32/64 无需手动清 deps；make clean 清掉全部中间产物"
	@echo "  test      - Run suites: make test / make test TEST=wasm / make test TEST=-net"
	@echo "  js        - Compile TypeScript files to JavaScript"
	@echo "  wasm      - Convert WAT files to WASM (requires wabt)"
	@echo "  npm-pkg   - Package distributable into $(NPM_PKG_DIR)"
	@echo "  gen-const - Cross-compile tools/gen_const.exe -> $(BUILD_DIR)/gen_const.exe"
	@echo "  wamr      - Build WAMR static library (auto-built on demand)"
	@echo "  execd      - examples/execd/main.tsx -> execd.exe（nowasm 底座，无 WAMR，省 297KB x86 / 262KB x64）"
	@echo "  clean     - Remove $(BUILD_DIR)/ (all intermediates)"
	@echo "  info      - Show build configuration"
	@echo "  help      - Show this help message"
