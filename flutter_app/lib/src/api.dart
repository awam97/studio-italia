import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';

/// The portal the app talks to. Override at build time: --dart-define=API_BASE=https://…
const apiBase = String.fromEnvironment('API_BASE', defaultValue: 'https://studioinitalia.net');

const _cookieName = 'studio-italia-session';
const _cookieKey = 'session-cookie';
const _localeKey = 'locale';

class ApiException implements Exception {
  ApiException(this.message, {this.status = 0});
  final String message;
  final int status;
  bool get isSignedOut => status == 401;
  @override
  String toString() => message;
}

/// Talks to the portal's own JSON API (student-portal/app/api) with the same session cookie the website uses.
class Api {
  Api({FlutterSecureStorage? storage, http.Client? client})
      : _storage = storage ?? const FlutterSecureStorage(),
        _client = client ?? http.Client();

  final FlutterSecureStorage _storage;
  final http.Client _client;
  String? _session;
  String locale = 'en';

  /// Called when the server says the session has ended, so the app can go back to sign-in.
  void Function()? onSignedOut;

  Future<void> restore() async {
    _session = await _read(_cookieKey);
    locale = await _read(_localeKey) ?? 'en';
  }

  // Keychain / Keystore errors (for example after restoring a phone backup) must not stop the app from starting.
  Future<String?> _read(String key) async {
    try {
      return await _storage.read(key: key);
    } catch (_) {
      return null;
    }
  }

  Future<void> _write(String key, String? value) async {
    try {
      if (value == null) {
        await _storage.delete(key: key);
      } else {
        await _storage.write(key: key, value: value);
      }
    } catch (_) {
      // The session still works until the app closes.
    }
  }

  bool get hasSession => _session != null;
  String? get sessionCookieValue => _session;
  static const sessionCookieName = _cookieName;

  Future<void> saveLocale(String value) async {
    locale = value;
    await _write(_localeKey, value);
    if (_session != null) {
      try {
        await post('/api/profile/locale', {'locale': value});
      } catch (_) {
        // The language still changes in the app; emails follow it at the next sign-in.
      }
    }
  }

  Map<String, String> _headers({bool json = false}) => {
        'accept': 'application/json',
        'x-studio-app': 'flutter',
        if (json) 'content-type': 'application/json',
        'cookie': ['lang=$locale', if (_session != null) '$_cookieName=$_session'].join('; '),
      };

  Future<void> _keepCookie(http.BaseResponse response) async {
    final header = response.headers['set-cookie'];
    if (header == null) return;
    final match = RegExp('$_cookieName=([^;]*)').firstMatch(header);
    if (match == null) return;
    final value = match.group(1)!;
    if (value.isEmpty) {
      _session = null;
      await _write(_cookieKey, null);
    } else {
      _session = value;
      await _write(_cookieKey, value);
    }
  }

  Future<dynamic> _send(String method, String path, {Object? body}) async {
    final request = http.Request(method, Uri.parse('$apiBase$path'))
      ..followRedirects = false
      ..headers.addAll(_headers(json: body != null));
    if (body != null) request.body = jsonEncode(body);
    late http.Response response;
    try {
      response = await http.Response.fromStream(await _client.send(request).timeout(const Duration(seconds: 30)));
    } catch (_) {
      throw ApiException('No connection. Check your internet and try again.');
    }
    return _decode(response);
  }

  Future<dynamic> _decode(http.Response response) async {
    await _keepCookie(response);
    // Pages that need a session redirect to /login when it has ended.
    final redirectedToLogin = response.statusCode >= 300 && response.statusCode < 400 && (response.headers['location'] ?? '').contains('/login');
    if (response.statusCode == 401 || redirectedToLogin) {
      final hadSession = _session != null;
      await clearSession();
      if (hadSession) onSignedOut?.call();
      throw ApiException('Please sign in again.', status: 401);
    }
    dynamic data;
    try {
      data = response.body.isEmpty ? null : jsonDecode(response.body);
    } catch (_) {
      data = null;
    }
    if (response.statusCode >= 400 || (response.statusCode >= 300 && data == null)) {
      final message = data is Map && data['error'] is String ? data['error'] as String : 'Something went wrong. Please try again.';
      throw ApiException(message, status: response.statusCode);
    }
    return data;
  }

  /// Headers for images the portal serves only to signed-in people (profile photos).
  Map<String, String> get imageHeaders => {'cookie': ['lang=$locale', if (_session != null) '$_cookieName=$_session'].join('; '), 'x-studio-app': 'flutter'};

  Future<dynamic> get(String path) => _send('GET', path);
  Future<dynamic> post(String path, Object body) => _send('POST', path, body: body);
  Future<dynamic> patch(String path, Object body) => _send('PATCH', path, body: body);
  Future<dynamic> put(String path, Object body) => _send('PUT', path, body: body);
  Future<dynamic> delete(String path, [Object? body]) => _send('DELETE', path, body: body);

  /// A file the portal serves with this session (document downloads).
  Future<Uint8List> getBytes(String path) async {
    final request = http.Request('GET', Uri.parse('$apiBase$path'))
      ..followRedirects = false
      ..headers.addAll(_headers());
    late http.Response response;
    try {
      response = await http.Response.fromStream(await _client.send(request).timeout(const Duration(seconds: 90)));
    } catch (_) {
      throw ApiException('No connection. Check your internet and try again.');
    }
    if (response.statusCode >= 300) await _decode(response);
    return response.bodyBytes;
  }

  Future<dynamic> upload(String path, {required Uint8List bytes, required String filename, required String mimeType, Map<String, String> fields = const {}}) async {
    final request = http.MultipartRequest('POST', Uri.parse('$apiBase$path'))
      ..followRedirects = false
      ..headers.addAll(_headers())
      ..fields.addAll(fields)
      ..files.add(http.MultipartFile.fromBytes('file', bytes, filename: filename, contentType: MediaType.parse(mimeType)));
    late http.Response response;
    try {
      response = await http.Response.fromStream(await _client.send(request).timeout(const Duration(seconds: 90)));
    } catch (_) {
      throw ApiException('No connection. Check your internet and try again.');
    }
    return _decode(response);
  }

  Future<Map<String, dynamic>> signIn(String email, String password) async {
    final data = await post('/api/auth/login', {'email': email.trim(), 'password': password, 'remember': true});
    return (data as Map<String, dynamic>)['user'] as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> register({required String name, required String email, required String password}) async {
    final data = await post('/api/auth/register', {'name': name.trim(), 'email': email.trim(), 'password': password, 'confirmPassword': password});
    return (data as Map<String, dynamic>)['user'] as Map<String, dynamic>;
  }

  /// The signed-in session (role, mustChangePassword), or null when there is none.
  Future<Map<String, dynamic>?> currentSession() async {
    if (_session == null) return null;
    try {
      final data = await get('/api/auth/me') as Map<String, dynamic>;
      return data['session'] as Map<String, dynamic>?;
    } on ApiException catch (error) {
      if (error.isSignedOut) return null;
      rethrow;
    }
  }

  Future<void> signOut() async {
    try {
      await post('/api/auth/logout', {});
    } catch (_) {
      // Signing out on the phone matters more than telling the server.
    }
    await clearSession();
  }

  Future<void> clearSession() async {
    _session = null;
    await _write(_cookieKey, null);
  }

  Uri portalUrl(String path) => Uri.parse('$apiBase$path');
}
