package bg.petarh.piano.importpdf;

import java.io.Serial;

public class PdfImportException extends RuntimeException {

    @Serial
    private static final long serialVersionUID = 1L;

    public PdfImportException(String message, Throwable cause) {
        super(message, cause);
    }

    public PdfImportException(String message) {
        super(message);
    }
}
