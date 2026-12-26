package com.harrispartypack.pad;

// Harris Party Pad — finds the big screen on the Wi-Fi. The party pack's server
// (Windows, Mac, Android or the start script) listens on port 8080, or the next free
// one up to 8090, so the phone knocks on every address on its own network and asks
// whoever answers for a file only the party pack has. Nothing is needed on the big
// screen's side. Plain Java (no Android classes): see android/pad/test/PadTest.java.

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import javax.net.SocketFactory;

public final class Finder {
    public static final int FIRST_PORT = 8080, LAST_PORT = 8090;
    // Wi-Fi drops the odd packet, and a lost first knock is only repeated after a second:
    // wait long enough for the second one to be answered
    private static final int KNOCK_MS = 1800, ASK_MS = 3500, AT_ONCE = 128;

    private Finder() { }

    /** How the knocks of the last search failed, and how many each way (for the phone's log). */
    public static final Map<String, Integer> failures = new ConcurrentHashMap<>();

    /** Every party pack ("ip:port") on the same networks as these addresses of ours. */
    public static List<String> find(SocketFactory sockets, Collection<String> mine) throws InterruptedException {
        Set<String> ips = new LinkedHashSet<>();
        for (String ip : mine) ips.addAll(neighbours(ip));
        return among(sockets, ips);
    }

    /** Every party pack ("ip:port") at these addresses. */
    public static List<String> among(SocketFactory sockets, Collection<String> ips) throws InterruptedException {
        failures.clear();
        // first the usual port everywhere, then the other ports of whoever is there
        Set<String> there = Collections.synchronizedSet(new LinkedHashSet<>());
        Set<String> found = Collections.synchronizedSet(new LinkedHashSet<>());
        each(ips, (ip) -> knock(sockets, ip, FIRST_PORT, there, found));
        List<String> more = new ArrayList<>();
        for (String ip : there) for (int p = FIRST_PORT + 1; p <= LAST_PORT; p++) more.add(ip + ":" + p);
        each(more, (a) -> knock(sockets, host(a), port(a), there, found));
        List<String> out = new ArrayList<>(found);
        Collections.sort(out);
        return out;
    }

    /** The 254 addresses that share a home network with this one. */
    static List<String> neighbours(String ip) {
        List<String> out = new ArrayList<>();
        String net = ip.substring(0, ip.lastIndexOf('.') + 1);
        for (int i = 1; i < 255; i++) out.add(net + i);
        return out;
    }

    private static void knock(SocketFactory sockets, String ip, int port, Set<String> there, Set<String> found) {
        try (Socket s = sockets.createSocket()) {
            s.connect(new InetSocketAddress(ip, port), KNOCK_MS);
            there.add(ip);
        } catch (IOException e) {
            failures.merge((e.getClass().getSimpleName() + " " + e.getMessage()).replaceAll("[/(]?\\d+\\.\\d+\\.\\d+\\.\\d+\\)?", "*").replaceAll("port \\d+", "port *"), 1, Integer::sum);
            // "refused" comes from a device that is on, with nothing at this port
            if (String.valueOf(e.getMessage()).toLowerCase(java.util.Locale.ROOT).contains("refused")) there.add(ip);
            return;
        }
        if (isPack(sockets, ip + ":" + port)) found.add(ip + ":" + port);
    }

    /** Is the party pack at this "ip:port"? */
    public static boolean isPack(SocketFactory sockets, String address) {
        try (Socket s = sockets.createSocket()) {
            s.connect(new InetSocketAddress(host(address), port(address)), ASK_MS);
            s.setSoTimeout(ASK_MS);
            s.getOutputStream().write(("GET /shared/phone.js HTTP/1.1\r\nHost: " + address + "\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.ISO_8859_1));
            s.getOutputStream().flush();
            InputStream in = s.getInputStream();
            ByteArrayOutputStream got = new ByteArrayOutputStream();
            byte[] buf = new byte[2048];
            long end = System.nanoTime() + ASK_MS * 1_000_000L;
            while (got.size() < 4096 && System.nanoTime() < end) {
                int n = in.read(buf);
                if (n < 0) break;
                got.write(buf, 0, n);
                String t = new String(got.toByteArray(), StandardCharsets.UTF_8);
                if (t.startsWith("HTTP/1.") && t.contains(" 200 ") && t.contains("Harris Party Pack")) return true;
            }
        } catch (IOException e) { /* not here */ }
        return false;
    }

    /** What someone typed ("http://192.168.1.20:8080/pad/", "192.168.1.20") as "ip:port", or null. */
    public static String address(String typed) {
        String t = String.valueOf(typed).trim().replaceFirst("(?i)^https?://", "").replaceFirst("/.*$", "");
        if (!t.matches("\\d{1,3}(\\.\\d{1,3}){3}(:\\d{1,5})?")) return null;
        if (t.indexOf(':') < 0) t += ":" + FIRST_PORT;
        for (String part : host(t).split("\\.")) if (Integer.parseInt(part) > 255) return null;
        if (port(t) < 1 || port(t) > 65535) return null;
        // home networks only (and this phone itself)
        return host(t).matches("(192\\.168|10\\.\\d+|172\\.(1[6-9]|2\\d|3[01])|127\\.\\d+|169\\.254)\\..*") ? t : null;
    }

    static String host(String address) { return address.substring(0, address.indexOf(':')); }
    static int port(String address) { return Integer.parseInt(address.substring(address.indexOf(':') + 1)); }

    private interface Job { void run(String s); }

    private static void each(Collection<String> list, Job job) throws InterruptedException {
        if (list.isEmpty()) return;
        ExecutorService pool = Executors.newFixedThreadPool(Math.min(AT_ONCE, list.size()));
        try {
            for (String s : list) pool.execute(() -> job.run(s));
            pool.shutdown();
            pool.awaitTermination(20, TimeUnit.SECONDS);
        } finally {
            pool.shutdownNow();
        }
    }
}
