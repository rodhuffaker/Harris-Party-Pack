// Tests for the phone app's search and pipe against the party pack's own server, on a
// normal JVM. Run from anywhere:  android/pad/test/run.sh

import com.harrispartypack.pad.Finder;
import com.harrispartypack.pad.Pipe;
import com.harrispartypack.tv.GameServer;

import java.net.HttpURLConnection;
import java.net.ServerSocket;
import java.net.URI;
import java.net.URL;
import java.net.http.HttpClient;
import java.net.http.WebSocket;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import javax.net.SocketFactory;

public class PadTest {
    static int pass = 0, fail = 0;

    interface Body { void run() throws Exception; }

    static void test(String name, Body b) {
        try { b.run(); pass++; System.out.println("  ok  " + name); }
        catch (Throwable t) { fail++; System.out.println("FAIL  " + name + "\n      " + t); }
    }

    static void check(boolean c, String m) { if (!c) throw new AssertionError(m); }

    static GameServer.Files files(String phoneJs) {
        return new GameServer.Files() {
            public byte[] read(String path) { return path.equals("shared/phone.js") ? phoneJs.getBytes(StandardCharsets.UTF_8) : null; }
            public boolean isDir(String path) { return false; }
        };
    }

    static final class Rx implements WebSocket.Listener {
        final LinkedBlockingQueue<String> got = new LinkedBlockingQueue<>();
        public CompletionStage<?> onText(WebSocket ws, CharSequence d, boolean last) { got.add(d.toString()); ws.request(1); return null; }
        public CompletionStage<?> onBinary(WebSocket ws, ByteBuffer d, boolean last) { got.add(StandardCharsets.UTF_8.decode(d).toString()); ws.request(1); return null; }
        public CompletionStage<?> onClose(WebSocket ws, int code, String why) { got.add("closed"); return null; }
        public void onError(WebSocket ws, Throwable t) { got.add("closed"); }
        String next() throws Exception { String s = got.poll(5, TimeUnit.SECONDS); check(s != null, "nothing came"); return s; }
    }

    static WebSocket ws(int port, String query, Rx rx) {
        return HttpClient.newHttpClient().newWebSocketBuilder().buildAsync(URI.create("ws://127.0.0.1:" + port + "/ws?" + query), rx).join();
    }

    static int get(int port) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL("http://127.0.0.1:" + port + "/shared/phone.js").openConnection(java.net.Proxy.NO_PROXY);
        c.setReadTimeout(5000);
        return c.getResponseCode();
    }

    public static void main(String[] args) throws Exception {
        SocketFactory sockets = SocketFactory.getDefault();
        GameServer one = new GameServer(files("// Harris Party Pack: one"), null, null);
        GameServer two = new GameServer(files("// Harris Party Pack: two"), null, null);
        GameServer other = new GameServer(files("something else"), null, null);
        int p1 = one.start(8080, 8090), p2 = two.start(8080, 8090), p3 = other.start(8080, 8090);

        test("finds every party pack on the network, on whichever port, and nothing else", () -> {
            List<String> found = Finder.among(sockets, List.of("127.0.0.1", "127.0.0.2"));
            check(found.contains("127.0.0.1:" + p1) && found.contains("127.0.0.1:" + p2), "missing one: " + found);
            check(!found.contains("127.0.0.1:" + p3), "took another server for the party pack");
        });

        test("reads an address however it's typed", () -> {
            check("192.168.1.20:8080".equals(Finder.address(" 192.168.1.20 ")), "bare");
            check("192.168.1.20:8081".equals(Finder.address("http://192.168.1.20:8081/games/farms/pad/")), "whole link");
            for (String bad : new String[] { "", "tv", "192.168.1", "192.168.1.300", "8.8.8.8", "10.0.0.1:99999", "https://example.com/" })
                check(Finder.address(bad) == null, "took " + bad);
        });

        Pipe pipe = new Pipe(() -> sockets);
        int port = pipe.start(0);

        test("pages and messages go through the pipe both ways", () -> {
            pipe.setTarget("127.0.0.1:" + p1);
            check(get(port) == 200, "page");
            Rx tv = new Rx(), pad = new Rx();
            WebSocket t = ws(p1, "role=game", tv);
            check(tv.next().contains("hello"), "hello");
            WebSocket p = ws(port, "id=me&slot=farms&name=Ann", pad);
            check(tv.next().contains("\"name\":\"Ann\""), "join");
            p.sendBinary(ByteBuffer.wrap("tap".getBytes()), true).join();
            check(tv.next().endsWith("tap"), "to the big screen");
            t.sendBinary(ByteBuffer.wrap("\u0001back".getBytes()), true).join();
            check(pad.next().equals("back"), "to the phone");
            // another party pack: the page's old connection ends, new ones go there
            pipe.setTarget("127.0.0.1:" + p2);
            check(pad.next().equals("closed"), "the old connection stayed open");
            check(tv.next().contains("leave"), "the old big screen wasn't told");
            check(get(port) == 200, "the new one doesn't answer");
        });

        test("with no big screen, or one that's gone, connections just close", () -> {
            for (String gone : new String[] { null, "127.0.0.1:1" }) {
                pipe.setTarget(gone);
                try { get(port); check(false, "answered"); } catch (java.io.IOException expected) { }
            }
        });

        test("a taken port isn't the end", () -> {
            try (ServerSocket taken = new ServerSocket(0, 1, java.net.InetAddress.getByAddress(new byte[] { 127, 0, 0, 1 }))) {
                Pipe q = new Pipe(() -> sockets);
                int got = q.start(taken.getLocalPort());
                check(got > 0 && got != taken.getLocalPort(), "port " + got);
                q.stop();
            }
        });

        System.out.println("\n" + pass + " passed, " + fail + " failed");
        System.exit(fail == 0 ? 0 : 1);
    }
}
