var PS = window.PS = window.PS || {}; PS.PACKS = PS.PACKS || {};
PS.PACKS.asm = {
    lang: "asm", label: "x86-64 asm", indent: 4,
    functions: [
        {
            id: "asm-double",
            title: "double",
            effect: "flood",
            purpose: "Double the watchdog timeout before HALCYON trips it.",
            sample: "rdi=21 -> 42",
            lines: [
                "double:",
                "    lea rax, [rdi + rdi]",
                "    ret"
            ]
        },
        {
            id: "asm-packet-bytes",
            title: "packet_bytes",
            effect: "flood",
            purpose: "Turn a packet count into bytes, 64 per packet.",
            sample: "rdi=3 -> 192",
            lines: [
                "packet_bytes:",
                "    mov rax, rdi",
                "    shl rax, 6",
                "    ret"
            ]
        },
        {
            id: "asm-packet-count",
            title: "packet_count",
            effect: "flood",
            purpose: "Work out how many packets a payload needs.",
            sample: "rdi=100, rsi=32 -> 4",
            lines: [
                "packet_count:",
                "    lea rax, [rdi + rsi - 1]",
                "    xor edx, edx",
                "    div rsi",
                "    ret"
            ]
        },
        {
            id: "asm-checksum",
            title: "checksum",
            effect: "flood",
            purpose: "Add up the words of a checkpoint before it is sent.",
            sample: "{1, 2, 3, 4} -> 10",
            lines: [
                "checksum:",
                "    xor eax, eax",
                "    xor ecx, ecx",
                ".loop:",
                "    cmp rcx, rsi",
                "    jae .done",
                "    add rax, [rdi + rcx*8]",
                "    inc rcx",
                "    jmp .loop",
                ".done:",
                "    ret"
            ]
        },
        {
            id: "asm-copy-chunk",
            title: "copy_chunk",
            effect: "flood",
            purpose: "Copy the next chunk of a stream into a buffer.",
            sample: "rdx=4 -> 4, dst = src",
            lines: [
                "copy_chunk:",
                "    xor ecx, ecx",
                ".loop:",
                "    cmp rcx, rdx",
                "    jae .done",
                "    mov al, [rsi + rcx]",
                "    mov [rdi + rcx], al",
                "    inc rcx",
                "    jmp .loop",
                ".done:",
                "    mov rax, rdx",
                "    ret"
            ]
        },
        {
            id: "asm-pack-pairs",
            title: "pack_pairs",
            effect: "flood",
            purpose: "Pack a byte stream into 16-bit words, two bytes at a time.",
            sample: "{1, 2, 3, 4} -> 2, {0x0102, 0x0304}",
            lines: [
                "pack_pairs:",
                "    shr rdx, 1",
                "    xor ecx, ecx",
                ".loop:",
                "    cmp rcx, rdx",
                "    jae .done",
                "    movzx eax, byte [rsi + rcx*2]",
                "    shl eax, 8",
                "    mov al, [rsi + rcx*2 + 1]",
                "    mov [rdi + rcx*2], ax",
                "    inc rcx",
                "    jmp .loop",
                ".done:",
                "    mov rax, rdx",
                "    ret"
            ]
        },
        {
            id: "asm-flip",
            title: "flip",
            effect: "jitter",
            purpose: "Flip a status light between on and off.",
            sample: "edi=1 -> 0",
            lines: [
                "flip:",
                "    mov eax, edi",
                "    xor eax, 1",
                "    ret"
            ]
        },
        {
            id: "asm-blink",
            title: "blink",
            effect: "jitter",
            purpose: "Blink an indicator, eight ticks on and eight off.",
            sample: "edi=9 -> 1",
            lines: [
                "blink:",
                "    mov eax, edi",
                "    shr eax, 3",
                "    and eax, 1",
                "    ret"
            ]
        },
        {
            id: "asm-abs-drift",
            title: "abs_drift",
            effect: "jitter",
            purpose: "Measure how far a clock has drifted, ignoring the sign.",
            sample: "rdi=-7 -> 7",
            lines: [
                "abs_drift:",
                "    mov rax, rdi",
                "    neg rax",
                "    cmovl rax, rdi",
                "    ret"
            ]
        },
        {
            id: "asm-clamp",
            title: "clamp",
            effect: "jitter",
            purpose: "Keep a flickering brightness inside its range.",
            sample: "rdi=300, rsi=0, rdx=255 -> 255",
            lines: [
                "clamp:",
                "    mov rax, rdi",
                "    cmp rax, rsi",
                "    cmovl rax, rsi",
                "    cmp rax, rdx",
                "    cmovg rax, rdx",
                "    ret"
            ]
        },
        {
            id: "asm-xorshift",
            title: "xorshift",
            effect: "jitter",
            purpose: "Stir a seed into the next pseudo-random number.",
            sample: "rdi=1 -> 1082269761",
            lines: [
                "xorshift:",
                "    mov rax, rdi",
                "    shl rax, 13",
                "    xor rax, rdi",
                "    mov rdx, rax",
                "    shr rdx, 7",
                "    xor rax, rdx",
                "    mov rdx, rax",
                "    shl rdx, 17",
                "    xor rax, rdx",
                "    ret"
            ]
        },
        {
            id: "asm-draw-bar",
            title: "draw_bar",
            effect: "jitter",
            purpose: "Render a text progress bar into a buffer.",
            sample: "rsi=3, rdx=8 -> \"###.....\"",
            lines: [
                "draw_bar:",
                "    xor ecx, ecx",
                ".loop:",
                "    cmp rcx, rdx",
                "    jae .done",
                "    mov al, '#'",
                "    cmp rcx, rsi",
                "    jb .put",
                "    mov al, '.'",
                ".put:",
                "    mov [rdi + rcx], al",
                "    inc rcx",
                "    jmp .loop",
                ".done:",
                "    mov rax, rdi",
                "    ret"
            ]
        },
        {
            id: "asm-is-odd",
            title: "is_odd",
            effect: "jobs",
            purpose: "Check whether a job number is odd.",
            sample: "edi=7 -> 1",
            lines: [
                "is_odd:",
                "    mov eax, edi",
                "    and eax, 1",
                "    ret"
            ]
        },
        {
            id: "asm-priority",
            title: "priority",
            effect: "jobs",
            purpose: "Combine a job level and its urgency into one rank.",
            sample: "rdi=2, rsi=3 -> 11",
            lines: [
                "priority:",
                "    lea rax, [rdi*4 + rsi]",
                "    ret"
            ]
        },
        {
            id: "asm-count-bits",
            title: "count_bits",
            effect: "jobs",
            purpose: "Count the jobs still set in an interrupt mask.",
            sample: "rdi=0b1011 -> 3",
            lines: [
                "count_bits:",
                "    xor eax, eax",
                ".loop:",
                "    test rdi, rdi",
                "    jz .done",
                "    lea rcx, [rdi - 1]",
                "    and rdi, rcx",
                "    inc eax",
                "    jmp .loop",
                ".done:",
                "    ret"
            ]
        },
        {
            id: "asm-djb2",
            title: "djb2",
            effect: "jobs",
            purpose: "Hash a job name to pick its queue.",
            sample: "\"a\" -> 177670",
            lines: [
                "djb2:",
                "    mov eax, 5381",
                ".loop:",
                "    movzx ecx, byte [rdi]",
                "    test ecx, ecx",
                "    jz .done",
                "    imul eax, eax, 33",
                "    add eax, ecx",
                "    inc rdi",
                "    jmp .loop",
                ".done:",
                "    ret"
            ]
        },
        {
            id: "asm-find-job",
            title: "find_job",
            effect: "jobs",
            purpose: "Find where a job id sits in the queue, or -1.",
            sample: "{4, 8, 15}, rsi=8 -> 1",
            lines: [
                "find_job:",
                "    xor eax, eax",
                ".loop:",
                "    cmp rax, rdx",
                "    jae .miss",
                "    cmp [rdi + rax*8], rsi",
                "    je .done",
                "    inc rax",
                "    jmp .loop",
                ".miss:",
                "    mov rax, -1",
                ".done:",
                "    ret"
            ]
        },
        {
            id: "asm-drop-id",
            title: "drop_id",
            effect: "jobs",
            purpose: "Filter every copy of one id out of a job queue.",
            sample: "{2, 7, 3, 7}, rsi=7 -> 2, {2, 3}",
            lines: [
                "drop_id:",
                "    xor eax, eax",
                "    xor ecx, ecx",
                ".loop:",
                "    cmp rcx, rdx",
                "    jae .done",
                "    mov r8, [rdi + rcx*8]",
                "    inc rcx",
                "    cmp r8, rsi",
                "    je .loop",
                "    mov [rdi + rax*8], r8",
                "    inc rax",
                "    jmp .loop",
                ".done:",
                "    ret"
            ]
        },
        {
            id: "asm-clear-slot",
            title: "clear_slot",
            effect: "gc",
            purpose: "Zero one slot of the register table.",
            sample: "[rdi] = 0",
            lines: [
                "clear_slot:",
                "    mov qword [rdi], 0",
                "    ret"
            ]
        },
        {
            id: "asm-kill-flag",
            title: "kill_flag",
            effect: "gc",
            purpose: "Clear one flag bit so its interrupt stays quiet.",
            sample: "rdi=0b111, rsi=1 -> 0b101",
            lines: [
                "kill_flag:",
                "    mov rax, rdi",
                "    btr rax, rsi",
                "    ret"
            ]
        },
        {
            id: "asm-clear-buffer",
            title: "clear_buffer",
            effect: "gc",
            purpose: "Zero a whole buffer before it is reused.",
            sample: "all rsi bytes are 0",
            lines: [
                "clear_buffer:",
                "    mov rcx, rsi",
                "    xor eax, eax",
                "    rep stosb",
                "    ret"
            ]
        },
        {
            id: "asm-ring-reset",
            title: "ring_reset",
            effect: "gc",
            purpose: "Empty a ring buffer and rewind its head and tail.",
            sample: "head = 0, tail = 0, buf zeroed",
            lines: [
                "ring_reset:",
                "    xor eax, eax",
                "    mov [rdi], rax",
                "    mov [rdi + 8], rax",
                "    mov rcx, [rdi + 24]",
                "    mov rdi, [rdi + 16]",
                "    rep stosb",
                "    ret"
            ]
        },
        {
            id: "asm-wipe-unused",
            title: "wipe_unused",
            effect: "gc",
            purpose: "Zero the unused tail of a buffer after a short read.",
            sample: "rsi=3, rdx=8 -> bytes 3..7 are 0",
            lines: [
                "wipe_unused:",
                "    cmp rsi, rdx",
                "    jae .done",
                ".loop:",
                "    mov byte [rdi + rsi], 0",
                "    inc rsi",
                "    cmp rsi, rdx",
                "    jb .loop",
                ".done:",
                "    ret"
            ]
        },
        {
            id: "asm-expire-slots",
            title: "expire_slots",
            effect: "gc",
            purpose: "Free checkpoint slots whose timestamps are older than the limit.",
            sample: "{5, 0, 900, 40}, rdx=100 -> 2",
            lines: [
                "expire_slots:",
                "    xor eax, eax",
                "    xor ecx, ecx",
                ".loop:",
                "    cmp rcx, rsi",
                "    jae .done",
                "    mov r8, [rdi + rcx*8]",
                "    inc rcx",
                "    test r8, r8",
                "    jz .loop",
                "    cmp r8, rdx",
                "    jae .loop",
                "    mov qword [rdi + rcx*8 - 8], 0",
                "    inc rax",
                "    jmp .loop",
                ".done:",
                "    ret"
            ]
        }
    ]
};
