import 'dart:convert';
import 'dart:async';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:web_socket_channel/web_socket_channel.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uuid/uuid.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await ApiService.discoverTopology();
  runApp(const SmartAccessApp());
}

class SmartAccessApp extends StatelessWidget {
  const SmartAccessApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'KINETIC SECURE',
      theme: ThemeData(
        brightness: Brightness.dark,
        primaryColor: const Color(0xFF2005A2),
        scaffoldBackgroundColor: const Color(0xFF0D0E1A),
        colorScheme: const ColorScheme.dark(
          primary: Color(0xFF2005A2),
          secondary: Color(0xFF21B042),
          surface: Color(0xFF141526),
          error: Color(0xFFE52112),
        ),
        fontFamily: 'Roboto',
      ),
      home: const AuthWrapper(),
    );
  }
}

class ApiService {
  static String baseUrl = 'http://localhost:3000/api';
  static String wsUrl = 'ws://localhost:3000';
  static String? _token;

  static Future<void> discoverTopology() async {
    try {
      // 1. Primary Priority: USB Debug Bridge (ADB Reverse Tunnel)
      final res = await http.get(Uri.parse('http://localhost:3000/api/health')).timeout(const Duration(seconds: 2));
      if (res.statusCode == 200) {
        baseUrl = 'http://localhost:3000/api';
        wsUrl = 'ws://localhost:3000';
        return;
      }
    } catch (_) {}
    
    // 2. Failsafe Topology: Local WiFi IP configuration
    baseUrl = 'http://10.3.156.164:3000/api';
    wsUrl = 'ws://10.3.156.164:3000';
  }

  static void setToken(String token) {
    _token = token;
  }

  static Future<Map<String, dynamic>> login(String email, String password) async {
    final response = await http.post(
      Uri.parse('$baseUrl/auth/login'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'email': email, 'password': password}),
    );
    if (response.statusCode == 200) {
      final data = jsonDecode(response.body)['data'];
      _token = data['token'];
      return data['user'];
    }
    throw Exception('Login failed');
  }

  static Future<Map<String, dynamic>> requestAccess(String timeOfDay, String proximity, bool trustedDevice) async {
    final response = await http.post(
      Uri.parse('$baseUrl/access/request'),
      headers: {
        'Content-Type': 'application/json',
        if (_token != null) 'Authorization': 'Bearer $_token',
      },
      body: jsonEncode({
        'time_of_day': timeOfDay,
        'proximity': proximity,
        'trusted_device': trustedDevice,
      }),
    );
    if (response.statusCode == 200) {
      return jsonDecode(response.body)['data'];
    }
    throw Exception('Request access failed');
  }

  static Future<Map<String, dynamic>> grantGuest(String phoneNumber) async {
    final response = await http.post(
      Uri.parse('$baseUrl/access/grant-guest'),
      headers: {
        'Content-Type': 'application/json',
        if (_token != null) 'Authorization': 'Bearer $_token',
      },
      body: jsonEncode({'phoneNumber': phoneNumber}),
    );
    if (response.statusCode == 200) {
      return jsonDecode(response.body)['data'];
    }
    throw Exception('Failed to provision mapping');
  }
}

class AuthWrapper extends StatefulWidget {
  const AuthWrapper({super.key});

  @override
  State<AuthWrapper> createState() => _AuthWrapperState();
}

class _AuthWrapperState extends State<AuthWrapper> {
  bool _isAuthenticated = false;
  Map<String, dynamic>? _user;

  @override
  Widget build(BuildContext context) {
    if (_isAuthenticated) {
      return DashboardScreen(user: _user!);
    }
    return LoginScreen(onLogin: (user) {
      setState(() {
        _user = user;
        _isAuthenticated = true;
      });
    });
  }
}

class LoginScreen extends StatefulWidget {
  final Function(Map<String, dynamic>) onLogin;
  const LoginScreen({super.key, required this.onLogin});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _emailController = TextEditingController(text: 'owner@smartaccess.io');
  final _passwordController = TextEditingController(text: 'owner123');
  bool _isLoading = false;

  void _login() async {
    setState(() => _isLoading = true);
    try {
      final user = await ApiService.login(_emailController.text, _passwordController.text);
      widget.onLogin(user);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Login Error: $e'),
          backgroundColor: Colors.red,
          duration: const Duration(seconds: 5),
        ));
      }
    } finally {
      setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.security, size: 60, color: Color(0xFF2005A2)),
              const SizedBox(height: 16),
              const Text('KINETIC SECURE', style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold, letterSpacing: 2)),
              const SizedBox(height: 48),
              TextField(
                controller: _emailController,
                decoration: const InputDecoration(labelText: 'Identification', border: OutlineInputBorder()),
              ),
              const SizedBox(height: 16),
              TextField(
                controller: _passwordController,
                decoration: const InputDecoration(labelText: 'Authorization Code', border: OutlineInputBorder()),
                obscureText: true,
              ),
              const SizedBox(height: 24),
              SizedBox(
                width: double.infinity,
                height: 50,
                child: ElevatedButton(
                  onPressed: _isLoading ? null : _login,
                  style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF2005A2)),
                  child: _isLoading ? const CircularProgressIndicator() : const Text('AUTHENTICATE'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class DashboardScreen extends StatefulWidget {
  final Map<String, dynamic> user;
  const DashboardScreen({super.key, required this.user});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  late WebSocketChannel _channel;
  Timer? _inactivityTimer;

  Map<String, dynamic> _deviceStates = {
    'door': {'locked': true},
    'light': {'on': false, 'brightness': 0},
    'alarm': {'active': true, 'triggered': false},
    'camera': {'operational': true, 'recording': true},
  };
  String _lastDecision = '';
  
  @override
  void initState() {
    super.initState();
    _resetInactivityTimer();
    _channel = WebSocketChannel.connect(Uri.parse(ApiService.wsUrl));
    _channel.sink.add(jsonEncode({
      'type': 'identify',
      'clientType': 'mobile',
      'role': widget.user['role'],
    }));
    _channel.stream.listen((message) {
      final data = jsonDecode(message);
      if (data['type'] == 'device_update') {
        setState(() => _deviceStates = data['payload']['devices']);
      } else if (data['type'] == 'notification') {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('${data['payload']['title']}: ${data['payload']['body']}'),
          backgroundColor: const Color(0xFF2005A2),
        ));
      } else if (data['type'] == 'access_decision') {
        setState(() => _lastDecision = data['payload']['decision']);
      }
    });
  }

  @override
  void dispose() {
    _inactivityTimer?.cancel();
    _channel.sink.close();
    super.dispose();
  }

  void _resetInactivityTimer() {
    _inactivityTimer?.cancel();
    _inactivityTimer = Timer(const Duration(seconds: 5), _triggerIntruder);
  }

  void _triggerIntruder() async {
    try {
      // Simulating a highly unauthorized context override (Unknown device, Night)
      await ApiService.requestAccess('night', 'near', false);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: $e')));
      }
    }
  }

  void _requestAccess() async {
    try {
      // Simulate real context (Time / BLE Prox / Device Identity)
      final timeOfDay = DateTime.now().hour > 6 && DateTime.now().hour < 18 ? 'day' : 'night';
      await ApiService.requestAccess(timeOfDay, 'near', true);
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Error: $e')));
    }
  }

  void _provisionGuest() {
    final phoneController = TextEditingController();
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF141526),
        title: const Text('PROVISION GUEST BINDING', style: TextStyle(fontSize: 16)),
        content: TextField(
          controller: phoneController,
          decoration: const InputDecoration(
            labelText: 'Target Client Phone Number',
            border: OutlineInputBorder(),
          ),
          keyboardType: TextInputType.phone,
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('CANCEL', style: TextStyle(color: Colors.grey))),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF2005A2)),
            onPressed: () async {
              Navigator.pop(ctx);
              try {
                final result = await ApiService.grantGuest(phoneController.text);
                if (mounted) {
                  showDialog(
                    context: context,
                    builder: (ctx2) => AlertDialog(
                      backgroundColor: const Color(0xFF141526),
                      title: const Text('✓ MAPPING GENERATED', style: TextStyle(color: Color(0xFF21B042), fontSize: 16)),
                      content: Text('Identity: ${result['username']}\nMapping ID: ${result['deviceId']}\nRole: GUEST', style: const TextStyle(fontFamily: 'monospace')),
                      actions: [TextButton(onPressed: () => Navigator.pop(ctx2), child: const Text('CLOSE'))],
                    )
                  );
                }
              } catch (e) {
                if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Provisioning Error: $e')));
              }
            },
            child: const Text('EXECUTE BINDING'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Listener(
      onPointerDown: (_) => _resetInactivityTimer(),
      behavior: HitTestBehavior.translucent,
      child: Scaffold(
        appBar: AppBar(
        title: const Text('CONTROL TERMINAL'),
        centerTitle: true,
        backgroundColor: const Color(0xFF1A1A2E),
      ),
      body: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          children: [
            // User Card
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFF141526),
                border: Border.all(color: const Color(0xFF2A2C40)),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(
                children: [
                  const CircleAvatar(
                    backgroundColor: Color(0xFF2005A2),
                    child: Icon(Icons.person, color: Colors.white),
                  ),
                  const SizedBox(width: 16),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(widget.user['username'], style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 18)),
                      Text('LEVEL: ${widget.user['role'].toUpperCase()}', style: const TextStyle(color: Colors.grey)),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 24),
            // Unlock & Intruder Buttons
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
              children: [
                GestureDetector(
                  onTap: () {
                    _resetInactivityTimer();
                    _requestAccess();
                  },
                  child: Container(
                    width: 140,
                    height: 140,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: const RadialGradient(
                        colors: [Color(0xFF3318CC), Color(0xFF2005A2)],
                      ),
                      boxShadow: [
                        BoxShadow(color: const Color(0xFF2005A2).withOpacity(0.5), blurRadius: 15, spreadRadius: 3),
                      ],
                    ),
                    child: const Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.lock_open, size: 40, color: Colors.white),
                        SizedBox(height: 8),
                        Text('ALLOW', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                      ],
                    ),
                  ),
                ),
                GestureDetector(
                  onTap: () {
                    _resetInactivityTimer();
                    _triggerIntruder();
                  },
                  child: Container(
                    width: 140,
                    height: 140,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: const RadialGradient(
                        colors: [Color(0xFFCC1818), Color(0xFFA20505)],
                      ),
                      boxShadow: [
                        BoxShadow(color: const Color(0xFFA20505).withOpacity(0.5), blurRadius: 15, spreadRadius: 3),
                      ],
                    ),
                    child: const Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.warning, size: 40, color: Colors.white),
                        SizedBox(height: 8),
                        Text('INTRUDER', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                      ],
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 24),
            // Provision Guest Outline Button
            ElevatedButton.icon(
              onPressed: () {
                _resetInactivityTimer();
                _provisionGuest();
              },
              icon: const Icon(Icons.person_add),
              label: const Text('PROVISION GUEST DEVICE'),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF141526),
                side: const BorderSide(color: Color(0xFF2005A2), width: 2),
                minimumSize: const Size(double.infinity, 50),
              ),
            ),
            const SizedBox(height: 12),
            if (_lastDecision.isNotEmpty) ...[
              Text('LAST DECISION: $_lastDecision', style: TextStyle(color: _lastDecision == 'ALLOW' ? Colors.green : Colors.red, fontWeight: FontWeight.bold)),
              const SizedBox(height: 24),
            ],
            // Devices Grid
            Expanded(
              child: GridView.count(
                crossAxisCount: 2,
                crossAxisSpacing: 16,
                mainAxisSpacing: 16,
                children: [
                  _DeviceCard(
                    title: 'FRONT DOOR',
                    status: _deviceStates['door']['locked'] ? 'LOCKED' : 'UNLOCKED',
                    icon: _deviceStates['door']['locked'] ? Icons.lock : Icons.lock_open,
                    color: _deviceStates['door']['locked'] ? const Color(0xFFE52112) : const Color(0xFF21B042),
                  ),
                  _DeviceCard(
                    title: 'LIVING RM',
                    status: _deviceStates['light']['on'] ? 'ON' : 'OFF',
                    icon: Icons.lightbulb,
                    color: _deviceStates['light']['on'] ? const Color(0xFFD4A017) : Colors.grey,
                  ),
                  _DeviceCard(
                    title: 'ALARM',
                    status: _deviceStates['alarm']['triggered'] ? 'TRIGGERED' : (_deviceStates['alarm']['active'] ? 'ARMED' : 'DISARMED'),
                    icon: Icons.warning,
                    color: _deviceStates['alarm']['triggered'] ? const Color(0xFFE52112) : (_deviceStates['alarm']['active'] ? const Color(0xFFD4A017) : const Color(0xFF21B042)),
                  ),
                  _DeviceCard(
                    title: 'CAMERA',
                    status: _deviceStates['camera']['operational'] ? 'ONLINE' : 'OFFLINE',
                    icon: Icons.camera_alt,
                    color: _deviceStates['camera']['operational'] ? const Color(0xFF2005A2) : const Color(0xFFE52112),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    ),
    );
  }
}

class _DeviceCard extends StatelessWidget {
  final String title;
  final String status;
  final IconData icon;
  final Color color;

  const _DeviceCard({required this.title, required this.status, required this.icon, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: const Color(0xFF141526),
        border: Border.all(color: color.withOpacity(0.5)),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(icon, size: 40, color: color),
          const SizedBox(height: 12),
          Text(title, style: const TextStyle(fontWeight: FontWeight.bold)),
          const SizedBox(height: 4),
          Text(status, style: TextStyle(color: color, fontWeight: FontWeight.bold, fontSize: 12)),
        ],
      ),
    );
  }
}
