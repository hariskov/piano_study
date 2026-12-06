package bg.petarh.piano.importpdf;

import java.net.URI;

public record AudiverisRelease(String version, URI uri, String sha256, long size) {

    // Pinned with its checksum, so the download is the file that was tested and nothing else.
    public static final AudiverisRelease PINNED = new AudiverisRelease("5.11.0",
            URI.create("https://github.com/Audiveris/audiveris/releases/download/5.11.0/Audiveris-5.11.0-ubuntu22.04-x86_64.deb"),
            "ae714594f40e54b1a4951fc3f914f08ae38fe5d07b7f2283b1a904fdb6e0a318", 78_048_872);
}
