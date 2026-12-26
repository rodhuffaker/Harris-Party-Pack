package com.harrispartypack.pad;

// Harris Party Pad — carries everything between the controller page and the big
// screen. The page is opened at http://localhost:<port>, and each connection it makes
// is passed on, byte for byte, to the party pack on the Wi-Fi. That matters because
// localhost counts as a secure address and http://192.168.x.x doesn't: this is what
// lets a game use the phone's microphone, camera and motion sensors with the ordinary
// web calls. It also gives the page one address whichever big screen it's playing on,
// so whatever a page saves on the phone is there at every party.
// Plain Java (no Android classes): see android/pad/test/PadTest.java.

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;
import javax.net.SocketFactory;

public final class Pipe {
    private final Supplier<SocketFactory> sockets; // asked each time: the phone may change Wi-Fi
    private final Set<Socket> open = ConcurrentHashMap.newKeySet();
    private volatile String target;
    private volatile boolean running;
    private ServerSocket listener;

    public Pipe(Supplier<SocketFactory> sockets) { this.sockets = sockets; }

    /** Listens on this phone only: on this port, or any free one if it's taken. */
    public int start(int port) throws IOException {
        InetAddress me = InetAddress.getByAddress(new byte[] { 127, 0, 0, 1 });
        ServerSocket s = new ServerSocket();
        try {
            s.setReuseAddress(true);
            s.bind(new InetSocketAddress(me, port), 64);
        } catch (IOException taken) {
            s.close();
            s = new ServerSocket(0, 64, me);
        }
        listener = s;
        running = true;
        daemon("pad-pipe", this::accept);
        return s.getLocalPort();
    }

    /** Which party pack to talk to ("ip:port", or null for none). Drops connections to the last one. */
    public void setTarget(String address) {
        target = address;
        for (Socket s : open) shut(s);
    }

    public void stop() {
        running = false;
        try { if (listener != null) listener.close(); } catch (IOException ignored) { }
        setTarget(null);
    }

    private void accept() {
        while (running) {
            try {
                Socket page = listener.accept();
                daemon("pad-conn", () -> join(page));
            } catch (IOException e) {
                if (!running) return;
            }
        }
    }

    private void join(Socket page) {
        open.add(page);
        Socket pack = null;
        try {
            String to = target;
            if (to == null) return;
            pack = sockets.get().createSocket();
            open.add(pack);
            pack.connect(new InetSocketAddress(Finder.host(to), Finder.port(to)), 4000);
            if (!to.equals(target)) return; // changed while connecting
            pack.setTcpNoDelay(true); // a tap goes out at once
            page.setTcpNoDelay(true);
            Socket far = pack;
            Thread back = daemon("pad-back", () -> copy(far, page));
            copy(page, far);
            back.join();
        } catch (IOException | InterruptedException e) {
            // the page sees the connection close, and tries again
        } finally {
            shut(page);
            if (pack != null) { shut(pack); open.remove(pack); }
            open.remove(page);
        }
    }

    private static void copy(Socket from, Socket to) {
        try {
            InputStream in = from.getInputStream();
            OutputStream out = to.getOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) >= 0) out.write(buf, 0, n);
            to.shutdownOutput(); // this side has finished; the other may still be talking
        } catch (IOException e) {
            shut(from);
            shut(to);
        }
    }

    private static void shut(Socket s) { try { s.close(); } catch (IOException ignored) { } }

    private static Thread daemon(String name, Runnable r) {
        Thread t = new Thread(r, name);
        t.setDaemon(true);
        t.start();
        return t;
    }
}
