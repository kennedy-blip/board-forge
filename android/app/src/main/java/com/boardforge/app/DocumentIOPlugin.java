package com.boardforge.app;

import android.app.Activity;
import android.database.Cursor;
import android.content.Intent;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;

import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.UUID;

@CapacitorPlugin(name = "DocumentIO")
public class DocumentIOPlugin extends Plugin {
    private File importDirectory() {
        File directory = new File(getContext().getCacheDir(), "imports");
        if (!directory.exists()) directory.mkdirs();
        return directory;
    }

    private File exportDirectory() {
        File directory = new File(getContext().getCacheDir(), "exports");
        if (!directory.exists()) directory.mkdirs();
        return directory;
    }

    private File scopedFile(File directory, String id) throws Exception {
        if (id == null || !id.matches("^[0-9a-fA-F-]{36}$")) throw new Exception("DOCUMENT_ID_INVALID");
        File file = new File(directory, id).getCanonicalFile();
        if (!file.getParentFile().equals(directory.getCanonicalFile())) throw new Exception("DOCUMENT_PATH_REJECTED");
        return file;
    }

    @PluginMethod
    public void pickImport(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[] {
            "text/plain", "application/x-chess-pgn", "application/json", "application/zip", "application/octet-stream"
        });
        startActivityForResult(call, intent, "handlePickImport");
    }

    @ActivityCallback
    private void handlePickImport(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("DOCUMENT_PICK_CANCELLED");
            return;
        }
        Uri uri = result.getData().getData();
        File target = new File(importDirectory(), UUID.randomUUID().toString());
        try (InputStream input = getContext().getContentResolver().openInputStream(uri);
             FileOutputStream output = new FileOutputStream(target)) {
            if (input == null) throw new Exception("DOCUMENT_OPEN_FAILED");
            long size = DocumentStreamHelper.copyLimited(input, output, DocumentStreamHelper.IMPORT_LIMIT);
            JSObject response = new JSObject();
            response.put("id", target.getName());
            response.put("size", size);
            String displayName = uri.getLastPathSegment();
            try (Cursor cursor = getContext().getContentResolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
                if (cursor != null && cursor.moveToFirst()) displayName = cursor.getString(0);
            }
            response.put("name", displayName == null ? "import.dat" : displayName);
            call.resolve(response);
        } catch (Exception error) {
            target.delete();
            call.reject(error.getMessage() == null ? "DOCUMENT_IMPORT_FAILED" : error.getMessage());
        }
    }

    @PluginMethod
    public void readChunk(PluginCall call) {
        try {
            File file = scopedFile(importDirectory(), call.getString("id"));
            Long offsetValue = call.getLong("offset");
            Integer lengthValue = call.getInt("length");
            long offset = offsetValue == null ? 0 : offsetValue;
            int length = lengthValue == null ? 0 : lengthValue;
            byte[] bytes = DocumentStreamHelper.readChunk(file, offset, length);
            JSObject response = new JSObject();
            response.put("base64", Base64.encodeToString(bytes, Base64.NO_WRAP));
            response.put("bytesRead", bytes.length);
            call.resolve(response);
        } catch (Exception error) {
            call.reject(error.getMessage() == null ? "DOCUMENT_READ_FAILED" : error.getMessage());
        }
    }

    @PluginMethod
    public void writeInline(PluginCall call) {
        try {
            String value = call.getString("content");
            if (value == null) throw new Exception("DOCUMENT_CONTENT_REQUIRED");
            byte[] bytes = DocumentStreamHelper.encodeInline(value);
            File target = new File(exportDirectory(), UUID.randomUUID().toString());
            try (FileOutputStream output = new FileOutputStream(target)) {
                output.write(bytes);
                output.flush();
            }
            JSObject response = new JSObject();
            response.put("id", target.getName());
            response.put("size", bytes.length);
            call.resolve(response);
        } catch (Exception error) {
            call.reject(error.getMessage() == null ? "DOCUMENT_INLINE_FAILED" : error.getMessage());
        }
    }

    @PluginMethod
    public void beginExport(PluginCall call) {
        try {
            File target = new File(exportDirectory(), UUID.randomUUID().toString());
            if (!target.createNewFile()) throw new Exception("DOCUMENT_EXPORT_CREATE_FAILED");
            JSObject response = new JSObject();
            response.put("id", target.getName());
            call.resolve(response);
        } catch (Exception error) { call.reject(error.getMessage() == null ? "DOCUMENT_EXPORT_CREATE_FAILED" : error.getMessage()); }
    }

    @PluginMethod
    public void writeExportChunk(PluginCall call) {
        try {
            File file = scopedFile(exportDirectory(), call.getString("id"));
            Long offsetValue = call.getLong("offset");
            String encoded = call.getString("base64");
            if (encoded == null) throw new Exception("DOCUMENT_CHUNK_REQUIRED");
            long offset = offsetValue == null ? 0 : offsetValue;
            byte[] bytes = Base64.decode(encoded, Base64.DEFAULT);
            DocumentStreamHelper.writeChunk(file, offset, bytes);
            JSObject response = new JSObject();
            response.put("bytesWritten", bytes.length);
            call.resolve(response);
        } catch (Exception error) { call.reject(error.getMessage() == null ? "DOCUMENT_CHUNK_WRITE_FAILED" : error.getMessage()); }
    }

    @PluginMethod
    public void discardExport(PluginCall call) {
        try {
            File file = scopedFile(exportDirectory(), call.getString("id"));
            JSObject response = new JSObject();
            response.put("deleted", !file.exists() || file.delete());
            call.resolve(response);
        } catch (Exception error) { call.reject(error.getMessage() == null ? "DOCUMENT_EXPORT_DISCARD_FAILED" : error.getMessage()); }
    }

    @PluginMethod
    public void saveExport(PluginCall call) {
        String id = call.getString("id");
        String filename = call.getString("filename");
        String mimeType = call.getString("mimeType");
        if (filename == null || filename.trim().isEmpty()) filename = "board-forge-export.zip";
        if (mimeType == null || mimeType.trim().isEmpty()) mimeType = "application/octet-stream";
        try {
            scopedFile(exportDirectory(), id);
        } catch (Exception error) {
            call.reject(error.getMessage());
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(mimeType);
        intent.putExtra(Intent.EXTRA_TITLE, filename);
        startActivityForResult(call, intent, "handleSaveExport");
    }

    @ActivityCallback
    private void handleSaveExport(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("DOCUMENT_EXPORT_CANCELLED");
            return;
        }
        try {
            File source = scopedFile(exportDirectory(), call.getString("id"));
            Uri destination = result.getData().getData();
            try (FileInputStream input = new FileInputStream(source);
                 OutputStream output = getContext().getContentResolver().openOutputStream(destination)) {
                if (output == null) throw new Exception("DOCUMENT_OUTPUT_FAILED");
                DocumentStreamHelper.copyLimited(input, output, Long.MAX_VALUE);
            }
            JSObject response = new JSObject();
            response.put("saved", true);
            response.put("size", source.length());
            call.resolve(response);
        } catch (Exception error) {
            call.reject(error.getMessage() == null ? "DOCUMENT_EXPORT_FAILED" : error.getMessage());
        }
    }

    @PluginMethod
    public void discardImport(PluginCall call) {
        try {
            File file = scopedFile(importDirectory(), call.getString("id"));
            boolean deleted = !file.exists() || file.delete();
            JSObject response = new JSObject();
            response.put("deleted", deleted);
            call.resolve(response);
        } catch (Exception error) {
            call.reject(error.getMessage() == null ? "DOCUMENT_DISCARD_FAILED" : error.getMessage());
        }
    }
}
