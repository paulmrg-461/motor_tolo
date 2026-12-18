package com.devpaul.motortolo;

import android.Manifest;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothServerSocket;
import android.bluetooth.BluetoothSocket;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.util.ArrayList;
import java.util.Enumeration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Puente de red nativo para MOTOR TOLO 3D:
 *  - WiFi / LAN: sockets TCP (un host y hasta 3 clientes).
 *  - Bluetooth: RFCOMM (servidor y cliente) usando UUID fijo.
 * Los mensajes son líneas JSON terminadas en \n; el transporte no interpreta
 * el contenido, solo lo entrega a JavaScript con el id de conexión.
 */
public class NetBridge {
    private static final String TAG = "MOTOR_NET";
    private static final UUID BT_UUID = UUID.fromString("8ce255c0-200a-11e0-ac64-0800200c9a66");
    private static final String BT_SERVICE = "MOTOR TOLO 3D";

    private final Activity activity;
    private final WebView webView;
    private final Object startLock = new Object();
    private final Map<Integer, Conn> conns = new ConcurrentHashMap<Integer, Conn>();
    private final AtomicInteger nextId = new AtomicInteger(1);
    private volatile boolean running = false;
    private volatile ServerSocket wifiServer = null;
    private volatile BluetoothServerSocket btServer = null;

    private class Conn {
        final int id;
        final Socket socket;
        final BluetoothSocket btSocket;
        final InputStream in;
        final OutputStream out;
        final Object writeLock = new Object();
        volatile boolean open = true;

        Conn(int id, Socket s, BluetoothSocket b, InputStream in, OutputStream out) {
            this.id = id;
            this.socket = s;
            this.btSocket = b;
            this.in = in;
            this.out = out;
        }

        void writeLine(String line) throws Exception {
            synchronized (writeLock) {
                if (!open || out == null) return;
                out.write((line + "\n").getBytes("UTF-8"));
                out.flush();
            }
        }

        void close() {
            open = false;
            try { if (out != null) out.close(); } catch (Exception ignored) { }
            try { if (in != null) in.close(); } catch (Exception ignored) { }
            try { if (socket != null) socket.close(); } catch (Exception ignored) { }
            try { if (btSocket != null) btSocket.close(); } catch (Exception ignored) { }
        }
    }

    public NetBridge(Activity activity, WebView webView) {
        this.activity = activity;
        this.webView = webView;
    }

    private void emit(final JSONObject obj) {
        try {
            final String json = obj.toString();
            activity.runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (webView != null) {
                        webView.evaluateJavascript(
                            "window.__TOLO_NET__&&window.__TOLO_NET__.onEvent(" + JSONObject.quote(json) + ")",
                            null
                        );
                    }
                }
            });
        } catch (Exception e) {
            Log.w(TAG, "emit error: " + e.getMessage());
        }
    }

    private void emitError(String transport, String message) {
        try {
            JSONObject o = new JSONObject();
            o.put("type", "error");
            o.put("transport", transport == null ? "" : transport);
            o.put("message", message == null ? "Error de conexion" : message);
            emit(o);
        } catch (Exception ignored) { }
    }

    private void emitConnected(int id) {
        try {
            JSONObject o = new JSONObject();
            o.put("type", "connected");
            o.put("conn", id);
            emit(o);
        } catch (Exception ignored) { }
    }

    private void registerConn(final int id, Socket socket, BluetoothSocket btSocket, InputStream in, OutputStream out) {
        final Conn c = new Conn(id, socket, btSocket, in, out);
        conns.put(id, c);
        emitConnected(id);
        Thread th = new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    BufferedReader reader = new BufferedReader(new InputStreamReader(c.in, "UTF-8"));
                    String line;
                    while (running && c.open && (line = reader.readLine()) != null) {
                        JSONObject o = new JSONObject();
                        o.put("type", "message");
                        o.put("conn", id);
                        o.put("line", line);
                        emit(o);
                    }
                } catch (Exception e) {
                    Log.i(TAG, "conn " + id + " ended: " + e.getMessage());
                } finally {
                    removeConn(id);
                }
            }
        });
        th.setDaemon(true);
        th.start();
    }

    private void removeConn(int id) {
        Conn c = conns.remove(id);
        if (c == null) return;
        c.close();
        try {
            JSONObject o = new JSONObject();
            o.put("type", "disconnected");
            o.put("conn", id);
            emit(o);
        } catch (Exception ignored) { }
    }

    @JavascriptInterface
    public boolean isNative() { return true; }

    @JavascriptInterface
    public String getLocalIp() {
        try {
            String fallback = "";
            Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
            while (ifaces != null && ifaces.hasMoreElements()) {
                NetworkInterface ni = ifaces.nextElement();
                if (!ni.isUp() || ni.isLoopback()) continue;
                String name = ni.getName() == null ? "" : ni.getName();
                Enumeration<InetAddress> addrs = ni.getInetAddresses();
                while (addrs.hasMoreElements()) {
                    InetAddress a = addrs.nextElement();
                    if (!(a instanceof Inet4Address) || a.isLoopbackAddress()) continue;
                    String ip = a.getHostAddress();
                    if (ip.startsWith("169.254.")) continue;
                    if (a.isSiteLocalAddress() && (name.startsWith("wlan") || name.startsWith("ap") || name.startsWith("swlan"))) {
                        return ip;
                    }
                    if (a.isSiteLocalAddress() && fallback.isEmpty()) fallback = ip;
                    if (fallback.isEmpty()) fallback = ip;
                }
            }
            return fallback;
        } catch (Exception e) {
            return "";
        }
    }

    @JavascriptInterface
    public boolean hasBluetoothPermission() {
        if (Build.VERSION.SDK_INT >= 31) {
            return activity.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED;
        }
        return true;
    }

    @JavascriptInterface
    public boolean requestBluetoothPermission() {
        if (Build.VERSION.SDK_INT >= 31 && !hasBluetoothPermission()) {
            activity.runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        activity.requestPermissions(new String[]{ Manifest.permission.BLUETOOTH_CONNECT }, 4301);
                    } catch (Exception ignored) { }
                }
            });
            return false;
        }
        return true;
    }

    @JavascriptInterface
    public boolean isBluetoothEnabled() {
        try {
            BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
            return adapter != null && adapter.isEnabled();
        } catch (Exception e) {
            return false;
        }
    }

    @JavascriptInterface
    public String getBluetoothName() {
        try {
            if (!hasBluetoothPermission()) return "";
            BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
            String n = adapter == null ? null : adapter.getName();
            return n == null ? "" : n;
        } catch (Exception e) {
            return "";
        }
    }

    @JavascriptInterface
    public String listBluetoothDevices() {
        JSONObject out = new JSONObject();
        try {
            if (!hasBluetoothPermission()) {
                out.put("devices", new JSONArray());
                out.put("error", "Permiso Bluetooth pendiente");
                return out.toString();
            }
            BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
            if (adapter == null) {
                out.put("devices", new JSONArray());
                out.put("error", "Este dispositivo no tiene Bluetooth");
                return out.toString();
            }
            if (!adapter.isEnabled()) {
                out.put("devices", new JSONArray());
                out.put("error", "Activa Bluetooth en Ajustes");
                return out.toString();
            }
            JSONArray arr = new JSONArray();
            for (BluetoothDevice d : adapter.getBondedDevices()) {
                JSONObject o = new JSONObject();
                String n = null;
                try { n = d.getName(); } catch (Exception ignored) { }
                o.put("name", n == null || n.trim().isEmpty() ? "Dispositivo Bluetooth" : n);
                o.put("address", d.getAddress());
                arr.put(o);
            }
            out.put("devices", arr);
        } catch (Exception e) {
            try {
                out.put("devices", new JSONArray());
                out.put("error", e.getMessage() == null ? "Error Bluetooth" : e.getMessage());
            } catch (Exception ignored) { }
        }
        return out.toString();
    }

    @JavascriptInterface
    public void startWifiHost(final int port) {
        synchronized (startLock) {
            stopInternal();
            running = true;
        }
        Thread th = new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    ServerSocket ss = new ServerSocket();
                    ss.setReuseAddress(true);
                    ss.bind(new InetSocketAddress(port));
                    wifiServer = ss;
                    JSONObject o = new JSONObject();
                    o.put("type", "listening");
                    o.put("transport", "wifi");
                    o.put("ip", getLocalIp());
                    o.put("port", port);
                    emit(o);
                    while (running) {
                        Socket s = ss.accept();
                        try { s.setTcpNoDelay(true); } catch (Exception ignored) { }
                        final int id = nextId.getAndIncrement();
                        registerConn(id, s, null, s.getInputStream(), s.getOutputStream());
                    }
                } catch (Exception e) {
                    if (running) {
                        running = false;
                        emitError("wifi", e.getMessage() == null ? "No se pudo abrir la sala WiFi" : e.getMessage());
                    }
                }
            }
        });
        th.setDaemon(true);
        th.start();
    }

    @JavascriptInterface
    public void joinWifi(final String host, final int port) {
        synchronized (startLock) {
            stopInternal();
            running = true;
        }
        Thread th = new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    Socket s = new Socket();
                    s.connect(new InetSocketAddress(host, port), 6500);
                    if (!running) { try { s.close(); } catch (Exception ignored) { } return; }
                    try { s.setTcpNoDelay(true); } catch (Exception ignored) { }
                    registerConn(0, s, null, s.getInputStream(), s.getOutputStream());
                } catch (Exception e) {
                    if (running) {
                        running = false;
                        emitError("wifi", e.getMessage() == null ? "No se pudo conectar a " + host : e.getMessage());
                    }
                }
            }
        });
        th.setDaemon(true);
        th.start();
    }

    @JavascriptInterface
    public void startBluetoothHost() {
        if (!hasBluetoothPermission()) {
            emitError("bluetooth", "Permiso Bluetooth pendiente");
            return;
        }
        BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
        if (adapter == null) {
            emitError("bluetooth", "Este dispositivo no tiene Bluetooth");
            return;
        }
        if (!adapter.isEnabled()) {
            emitError("bluetooth", "Activa Bluetooth en Ajustes");
            return;
        }
        synchronized (startLock) {
            stopInternal();
            running = true;
        }
        Thread th = new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    BluetoothAdapter ad = BluetoothAdapter.getDefaultAdapter();
                    ad.cancelDiscovery();
                    BluetoothServerSocket bs = ad.listenUsingRfcommWithServiceRecord(BT_SERVICE, BT_UUID);
                    btServer = bs;
                    JSONObject o = new JSONObject();
                    o.put("type", "listening");
                    o.put("transport", "bluetooth");
                    o.put("ip", "");
                    o.put("port", 0);
                    emit(o);
                    while (running) {
                        BluetoothSocket s = bs.accept();
                        if (!running) {
                            try { s.close(); } catch (Exception ignored) { }
                            break;
                        }
                        final int id = nextId.getAndIncrement();
                        registerConn(id, null, s, s.getInputStream(), s.getOutputStream());
                    }
                } catch (Exception e) {
                    if (running) {
                        running = false;
                        emitError("bluetooth", e.getMessage() == null ? "No se pudo abrir la sala Bluetooth" : e.getMessage());
                    }
                }
            }
        });
        th.setDaemon(true);
        th.start();
    }

    @JavascriptInterface
    public void joinBluetooth(final String address) {
        if (!hasBluetoothPermission()) {
            emitError("bluetooth", "Permiso Bluetooth pendiente");
            return;
        }
        synchronized (startLock) {
            stopInternal();
            running = true;
        }
        Thread th = new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
                    if (adapter == null) { emitError("bluetooth", "Este dispositivo no tiene Bluetooth"); running = false; return; }
                    if (!adapter.isEnabled()) { emitError("bluetooth", "Activa Bluetooth en Ajustes"); running = false; return; }
                    adapter.cancelDiscovery();
                    BluetoothDevice dev = adapter.getRemoteDevice(address);
                    BluetoothSocket s = dev.createRfcommSocketToServiceRecord(BT_UUID);
                    s.connect();
                    if (!running) { try { s.close(); } catch (Exception ignored) { } return; }
                    registerConn(0, null, s, s.getInputStream(), s.getOutputStream());
                } catch (Exception e) {
                    if (running) {
                        running = false;
                        emitError("bluetooth", e.getMessage() == null ? "No se pudo conectar por Bluetooth" : e.getMessage());
                    }
                }
            }
        });
        th.setDaemon(true);
        th.start();
    }

    @JavascriptInterface
    public void sendTo(int connId, String line) {
        Conn c = conns.get(connId);
        if (c == null) return;
        try {
            c.writeLine(line);
        } catch (Exception e) {
            removeConn(connId);
        }
    }

    @JavascriptInterface
    public void broadcast(String line) {
        List<Conn> list = new ArrayList<Conn>(conns.values());
        for (Conn c : list) {
            try {
                c.writeLine(line);
            } catch (Exception e) {
                removeConn(c.id);
            }
        }
    }

    private void stopInternal() {
        running = false;
        ServerSocket ws = wifiServer;
        wifiServer = null;
        if (ws != null) { try { ws.close(); } catch (Exception ignored) { } }
        BluetoothServerSocket bs = btServer;
        btServer = null;
        if (bs != null) { try { bs.close(); } catch (Exception ignored) { } }
        List<Conn> list = new ArrayList<Conn>(conns.values());
        conns.clear();
        for (Conn c : list) c.close();
    }

    @JavascriptInterface
    public void stop() {
        synchronized (startLock) {
            stopInternal();
        }
    }

    public void shutdown() {
        synchronized (startLock) {
            stopInternal();
        }
    }
}
