package com.boardforge.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertArrayEquals;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.Arrays;

import org.junit.Test;

public class DocumentStreamHelperTest {
    @Test
    public void acceptsExactlyTenMiBImport() throws Exception {
        byte[] bytes = new byte[DocumentStreamHelper.IMPORT_LIMIT];
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        long copied = DocumentStreamHelper.copyLimited(new ByteArrayInputStream(bytes), output, DocumentStreamHelper.IMPORT_LIMIT);
        assertEquals(DocumentStreamHelper.IMPORT_LIMIT, copied);
        assertEquals(DocumentStreamHelper.IMPORT_LIMIT, output.size());
    }

    @Test(expected = IOException.class)
    public void rejectsTenMiBPlusOneImport() throws Exception {
        byte[] bytes = new byte[DocumentStreamHelper.IMPORT_LIMIT + 1];
        DocumentStreamHelper.copyLimited(new ByteArrayInputStream(bytes), new ByteArrayOutputStream(), DocumentStreamHelper.IMPORT_LIMIT);
    }

    @Test
    public void acceptsMaximumChunkAndReadsRequestedRange() throws Exception {
        File file = File.createTempFile("board-forge-chunk", ".bin");
        byte[] source = new byte[DocumentStreamHelper.CHUNK_LIMIT + 32];
        for (int i = 0; i < source.length; i++) source[i] = (byte) (i % 127);
        try (FileOutputStream output = new FileOutputStream(file)) { output.write(source); }
        byte[] chunk = DocumentStreamHelper.readChunk(file, 16, DocumentStreamHelper.CHUNK_LIMIT);
        assertEquals(DocumentStreamHelper.CHUNK_LIMIT, chunk.length);
        assertArrayEquals(Arrays.copyOfRange(source, 16, 16 + DocumentStreamHelper.CHUNK_LIMIT), chunk);
        file.delete();
    }

    @Test(expected = IOException.class)
    public void rejectsChunkLargerThan256KiB() throws Exception {
        File file = File.createTempFile("board-forge-chunk-limit", ".bin");
        try { DocumentStreamHelper.readChunk(file, 0, DocumentStreamHelper.CHUNK_LIMIT + 1); }
        finally { file.delete(); }
    }

    @Test
    public void acceptsExactlyTwoMiBInlinePayload() throws Exception {
        String value = "x".repeat(DocumentStreamHelper.INLINE_LIMIT);
        assertEquals(DocumentStreamHelper.INLINE_LIMIT, DocumentStreamHelper.encodeInline(value).length);
    }

    @Test(expected = IOException.class)
    public void rejectsTwoMiBPlusOneInlinePayload() throws Exception {
        String value = "x".repeat(DocumentStreamHelper.INLINE_LIMIT + 1);
        DocumentStreamHelper.encodeInline(value);
    }
}
