package com.boardforge.app;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;

public final class DocumentStreamHelper {
    public static final int IMPORT_LIMIT = 10 * 1024 * 1024;
    public static final int CHUNK_LIMIT = 256 * 1024;
    public static final int INLINE_LIMIT = 2 * 1024 * 1024;
    private DocumentStreamHelper() {}

    public static long copyLimited(InputStream input, OutputStream output, long limit) throws IOException {
        byte[] buffer = new byte[8192];
        long total = 0;
        int count;
        while ((count = input.read(buffer)) != -1) {
            if (total + count > limit) throw new IOException("DOCUMENT_SIZE_LIMIT");
            output.write(buffer, 0, count);
            total += count;
        }
        output.flush();
        return total;
    }

    public static byte[] readChunk(File file, long offset, int length) throws IOException {
        if (offset < 0 || length < 0 || length > CHUNK_LIMIT) throw new IOException("DOCUMENT_CHUNK_LIMIT");
        try (RandomAccessFile input = new RandomAccessFile(file, "r")) {
            if (offset >= input.length() || length == 0) return new byte[0];
            input.seek(offset);
            int actual = (int) Math.min(length, input.length() - offset);
            byte[] bytes = new byte[actual];
            input.readFully(bytes);
            return bytes;
        }
    }

    public static void writeChunk(File file, long offset, byte[] bytes) throws IOException {
        if (offset < 0 || bytes.length > CHUNK_LIMIT) throw new IOException("DOCUMENT_CHUNK_LIMIT");
        try (RandomAccessFile output = new RandomAccessFile(file, "rw")) {
            output.seek(offset);
            output.write(bytes);
        }
    }

    public static byte[] encodeInline(String value) throws IOException {
        byte[] bytes = value.getBytes(java.nio.charset.StandardCharsets.UTF_8);
        if (bytes.length > INLINE_LIMIT) throw new IOException("DOCUMENT_INLINE_LIMIT");
        return bytes;
    }

    public static long copyFile(File source, OutputStream output) throws IOException {
        try (InputStream input = new FileInputStream(source)) {
            return copyLimited(input, output, Long.MAX_VALUE);
        }
    }
}
