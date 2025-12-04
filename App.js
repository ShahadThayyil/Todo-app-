import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  LayoutAnimation,
  UIManager,
  SafeAreaView,
  Image,
  Pressable,
  Animated,
  ActivityIndicator,
  Alert,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
  LogBox,
  Keyboard
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';

// --- 1. CONFIGURATION ---

LogBox.ignoreLogs(['Encountered two children']); // Suppress minor React warnings

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const theme = {
  bg: '#F8FAFC',
  card: '#FFFFFF',
  sidebar: '#FFFFFF',
  primary: '#3B82F6',
  text: '#1E293B',
  subText: '#64748B',
  danger: '#EF4444',
  success: '#10B981',
  inputBg: '#F1F5F9',
  inputFocus: '#DBEAFE',
  border: '#E2E8F0',
};

const notify = (title, msg) => {
  if (Platform.OS === 'web') {
    alert(`${title}: ${msg}`);
  } else {
    Alert.alert(title, msg);
  }
};

// --- 2. CUSTOM COMPONENTS ---

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const ScaleButton = ({ onPress, style, children }) => {
  const scaleValue = useRef(new Animated.Value(1)).current;
  const [hover, setHover] = useState(false);

  const animate = (to) => {
    Animated.spring(scaleValue, { toValue: to, useNativeDriver: true, speed: 20, bounciness: 10 }).start();
  };

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={() => animate(0.95)}
      onPressOut={() => animate(1)}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      style={[{ transform: [{ scale: scaleValue }], opacity: hover ? 0.8 : 1 }, style]}
    >
      {children}
    </AnimatedPressable>
  );
};

const AnimatedInput = ({ value, onChangeText, placeholder, secureTextEntry, autoCapitalize, style, onSubmitEditing }) => {
  const [isFocused, setIsFocused] = useState(false);
  const focusAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(focusAnim, { toValue: isFocused ? 1 : 0, duration: 300, useNativeDriver: false }).start();
  }, [isFocused]);

  const borderColor = focusAnim.interpolate({ inputRange: [0, 1], outputRange: [theme.inputBg, theme.primary] });
  const backgroundColor = focusAnim.interpolate({ inputRange: [0, 1], outputRange: [theme.inputBg, '#EFF6FF'] });

  return (
    <Animated.View style={[styles.inputContainer, { borderColor, backgroundColor }, style]}>
      <TextInput
        style={[styles.textInput, Platform.OS === 'web' && { outlineStyle: 'none' }]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.subText}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize}
        onSubmitEditing={() => {
          if (Platform.OS !== 'web') Keyboard?.dismiss();
          onSubmitEditing && onSubmitEditing();
        }}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        cursorColor={theme.primary}
        selectionColor={theme.primary}
      />
    </Animated.View>
  );
};

const pickImage = async () => {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    notify('Permission needed', 'We need access to your photos to upload a profile picture.');
    return null;
  }
  let result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.5,
    base64: true,
  });
  if (!result.canceled) {
    return `data:image/jpeg;base64,${result.assets[0].base64}`;
  }
  return null;
};

// --- 3. AUTH SCREEN ---

const AuthScreen = ({ onLogin }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [avatar, setAvatar] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleImagePick = async () => {
    const base64Img = await pickImage();
    if (base64Img) setAvatar(base64Img);
  };

  const handleSubmit = async () => {
    if (!email || !password || (!isLogin && !name)) {
      notify('Error', 'Please fill in all fields');
      return;
    }
    setLoading(true);
    setTimeout(async () => {
      try {
        if (isLogin) {
          const userStr = await AsyncStorage.getItem(`user_${email}`);
          if (!userStr) throw new Error('User not found. Sign up first.');
          const user = JSON.parse(userStr);
          if (user.password !== password) throw new Error('Incorrect password.');
          await AsyncStorage.setItem('session', JSON.stringify(user));
          onLogin(user);
        } else {
          const finalAvatar = avatar || `https://ui-avatars.com/api/?name=${name}&background=random&color=0F172A&name=${name}`;
          const newUser = { name, email, password, avatar: finalAvatar };
          await AsyncStorage.setItem(`user_${email}`, JSON.stringify(newUser));
          await AsyncStorage.setItem('session', JSON.stringify(newUser));
          onLogin(newUser);
        }
      } catch (err) {
        notify('Error', err.message);
      } finally {
        setLoading(false);
      }
    }, 800);
  };

  return (
    <View style={styles.centerContainer}>
      <View style={styles.authCard}>
        <Text style={styles.title}>{isLogin ? 'Welcome Back' : 'Create Account'}</Text>
        <Text style={styles.subtitle}>{isLogin ? 'Login to your tasks' : 'Upload photo & join us'}</Text>
        {!isLogin && (
          <View style={{ alignItems: 'center', marginBottom: 20 }}>
            <TouchableOpacity onPress={handleImagePick} style={styles.imagePickerBtn}>
              {avatar ? (
                <Image source={{ uri: avatar }} style={styles.pickerImage} />
              ) : (
                <View style={styles.pickerPlaceholder}>
                  <Ionicons name="camera" size={24} color={theme.subText} />
                  <Text style={styles.pickerText}>Upload</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        )}
        {!isLogin && <AnimatedInput placeholder="Full Name" value={name} onChangeText={setName} style={styles.gap} />}
        <AnimatedInput placeholder="Email" value={email} onChangeText={setEmail} autoCapitalize="none" style={styles.gap} />
        <AnimatedInput placeholder="Password" value={password} onChangeText={setPassword} secureTextEntry style={{ marginBottom: 24 }} onSubmitEditing={handleSubmit} />
        <ScaleButton style={styles.primaryBtn} onPress={handleSubmit}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>{isLogin ? 'Login' : 'Sign Up'}</Text>}
        </ScaleButton>
        <Pressable onPress={() => setIsLogin(!isLogin)} style={{ marginTop: 20 }}>
          <Text style={styles.linkText}>{isLogin ? "No account? Sign up" : "Have an account? Login"}</Text>
        </Pressable>
      </View>
    </View>
  );
};

// --- 4. MAIN SCREEN ---

const MainScreen = ({ user, onLogout }) => {
  const [task, setTask] = useState('');
  const [todos, setTodos] = useState([]);
  const [categories, setCategories] = useState(['All', 'Personal', 'Work', 'Shopping']);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  const { width } = useWindowDimensions();
  const isLargeScreen = width >= 768;
  const sidebarAnim = useRef(new Animated.Value(-300)).current;

  useEffect(() => {
    const load = async () => {
      try {
        const storedTodos = await AsyncStorage.getItem(`todos_${user.email}`);
        if (storedTodos) setTodos(JSON.parse(storedTodos));
      } catch (e) { console.error(e); }
      setIsLoaded(true);
    };
    load();
  }, []);

  useEffect(() => {
    if (isLoaded) AsyncStorage.setItem(`todos_${user.email}`, JSON.stringify(todos));
  }, [todos, isLoaded]);

  useEffect(() => {
    Animated.timing(sidebarAnim, {
      toValue: isSidebarOpen ? 0 : -300,
      duration: 250,
      useNativeDriver: true,
    }).start();
  }, [isSidebarOpen]);

  const addTask = () => {
    if (!task.trim()) return;
    const cat = selectedCategory === 'All' ? 'Personal' : selectedCategory;
    
    if (Platform.OS !== 'web') LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    
    const newTask = { 
      id: Date.now().toString(), 
      text: task, 
      completed: false, 
      category: cat
    };

    setTodos([newTask, ...todos]);
    setTask('');
    if (Platform.OS !== 'web') Keyboard?.dismiss();
  };

  const toggleTask = (id) => {
    if (Platform.OS !== 'web') LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setTodos(todos.map(t => t.id === id ? { ...t, completed: !t.completed } : t));
  };

  const deleteTask = (id) => {
    if (Platform.OS !== 'web') LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setTodos(todos.filter(t => t.id !== id));
  };

  const visibleTodos = selectedCategory === 'All' ? todos : todos.filter(t => t.category === selectedCategory);

  const SidebarContent = () => (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={styles.sidebarHeader}>
        <Image source={{ uri: user.avatar }} style={styles.sidebarAvatar} />
        <Text style={styles.sidebarName}>{user.name}</Text>
        <Text style={styles.sidebarEmail}>{user.email}</Text>
      </View>
      <View style={styles.divider} />
      <Text style={styles.sidebarLabel}>CATEGORIES</Text>
      <ScrollView>
        {categories.map(cat => (
          <TouchableOpacity
            key={cat}
            style={[styles.catItem, selectedCategory === cat && styles.catItemSelected]}
            onPress={() => {
              setSelectedCategory(cat);
              if (!isLargeScreen) setIsSidebarOpen(false);
            }}
          >
            <Ionicons name={cat === 'All' ? 'grid' : 'folder'} size={20} color={selectedCategory === cat ? theme.primary : theme.subText} />
            <Text style={[styles.catText, selectedCategory === cat && styles.catTextSelected]}>{cat}</Text>
            <View style={[styles.countBadge, selectedCategory === cat && { backgroundColor: '#DBEAFE' }]}>
              <Text style={[styles.countText, selectedCategory === cat && { color: theme.primary }]}>
                {cat === 'All' ? todos.length : todos.filter(t => t.category === cat).length}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <View style={styles.divider} />
      <ScaleButton style={styles.logoutBtn} onPress={onLogout}>
        <Ionicons name="log-out-outline" size={20} color={theme.danger} />
        <Text style={styles.logoutText}>Log Out</Text>
      </ScaleButton>
    </SafeAreaView>
  );

  return (
    <View style={styles.mainContainerRow}>
      {isLargeScreen && <View style={styles.desktopSidebar}><SidebarContent /></View>}
      {!isLargeScreen && isSidebarOpen && <Pressable style={styles.modalOverlay} onPress={() => setIsSidebarOpen(false)} />}
      {!isLargeScreen && <Animated.View style={[styles.sidebarDrawer, { transform: [{ translateX: sidebarAnim }] }]}><SidebarContent /></Animated.View>}

      <View style={styles.contentArea}>
        <View style={styles.header}>
          {!isLargeScreen && (
            <ScaleButton onPress={() => setIsSidebarOpen(true)} style={styles.menuBtn}>
              <Ionicons name="menu" size={28} color={theme.text} />
            </ScaleButton>
          )}
          <Text style={styles.headerTitle}>{selectedCategory}</Text>
          {!isLargeScreen && (
            <ScaleButton style={styles.avatarContainer}>
              <Image source={{ uri: user.avatar }} style={styles.avatar} />
            </ScaleButton>
          )}
        </View>

        <FlatList
          data={visibleTodos}
          renderItem={({ item }) => (
            <View style={styles.todoItem}>
              <Pressable style={styles.todoContent} onPress={() => toggleTask(item.id)}>
                <Ionicons name={item.completed ? "checkmark-circle" : "ellipse-outline"} size={24} color={item.completed ? theme.success : theme.primary} />
                <View style={{ marginLeft: 12, flex: 1 }}>
                  <Text style={[styles.todoText, item.completed && styles.todoTextDone]}>{item.text}</Text>
                  <Text style={styles.todoCategory}>{item.category}</Text>
                </View>
              </Pressable>
              <Pressable onPress={() => deleteTask(item.id)} style={styles.deleteBtn}>
                <Ionicons name="trash-outline" size={20} color={theme.danger} />
              </Pressable>
            </View>
          )}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="folder-open-outline" size={60} color={theme.border} />
              <Text style={styles.emptyText}>No tasks in {selectedCategory}.</Text>
            </View>
          }
        />

        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.inputWrapper}>
          <View style={styles.inputBar}>
            <TextInput
              style={[styles.inputBarText, Platform.OS === 'web' && { outlineStyle: 'none' }]}
              placeholder={`Add to ${selectedCategory === 'All' ? 'Personal' : selectedCategory}...`}
              placeholderTextColor={theme.subText}
              value={task}
              onChangeText={setTask}
              onSubmitEditing={addTask}
              cursorColor={theme.primary}
              selectionColor={theme.primary}
            />
            <ScaleButton onPress={addTask} style={styles.addBtn}>
              <Ionicons name="arrow-up" size={24} color="#fff" />
            </ScaleButton>
          </View>
        </KeyboardAvoidingView>
      </View>
    </View>
  );
};

// --- APP ROOT ---

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const session = await AsyncStorage.getItem('session');
        if (session) setUser(JSON.parse(session));
      } catch (e) {} finally { setChecking(false); }
    };
    checkSession();
  }, []);

  const logout = async () => {
    await AsyncStorage.removeItem('session');
    setUser(null);
  };

  if (checking) return <View style={[styles.centerContainer, { backgroundColor: theme.bg }]}><ActivityIndicator size="large" color={theme.primary} /></View>;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" backgroundColor={theme.bg} />
      <View style={styles.appContainer}>
        {user ? <MainScreen user={user} onLogout={logout} /> : <AuthScreen onLogin={setUser} />}
      </View>
    </SafeAreaView>
  );
}

// --- STYLES ---

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: theme.bg },
  appContainer: { flex: 1, width: '100%', alignSelf: 'center' }, 
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },

  // LAYOUT
  mainContainerRow: { flex: 1, flexDirection: 'row' },
  desktopSidebar: { width: 280, backgroundColor: theme.sidebar, borderRightWidth: 1, borderRightColor: theme.border, padding: 20 },
  sidebarDrawer: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 280, backgroundColor: theme.sidebar, zIndex: 20, padding: 20, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 20, elevation: 20 },
  contentArea: { flex: 1, backgroundColor: theme.bg },

  // AUTH
  authCard: { width: '100%', maxWidth: 400, backgroundColor: theme.card, borderRadius: 24, padding: 32, borderWidth: 1, borderColor: theme.border, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 15, elevation: 5 },
  title: { fontSize: 28, fontWeight: '800', color: theme.text, textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 16, color: theme.subText, textAlign: 'center', marginBottom: 20 },
  primaryBtn: { backgroundColor: theme.primary, borderRadius: 16, height: 56, justifyContent: 'center', alignItems: 'center', shadowColor: theme.primary, shadowOpacity: 0.2, shadowRadius: 10, elevation: 4 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  linkText: { color: theme.primary, textAlign: 'center', fontWeight: '600' },
  gap: { marginBottom: 16 },
  imagePickerBtn: { width: 100, height: 100, borderRadius: 50, backgroundColor: theme.inputBg, justifyContent: 'center', alignItems: 'center', overflow: 'hidden', borderWidth: 2, borderColor: theme.border, borderStyle: 'dashed' },
  pickerImage: { width: '100%', height: '100%' },
  pickerPlaceholder: { alignItems: 'center' },
  pickerText: { color: theme.subText, fontSize: 10, marginTop: 4 },
  inputContainer: { borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  textInput: { color: theme.text, fontSize: 16, padding: 16, width: '100%' },

  // HEADER
  header: { flexDirection: 'row', alignItems: 'center', padding: 20, paddingTop: Platform.OS === 'android' ? 40 : 20, justifyContent: 'space-between' },
  headerTitle: { fontSize: 22, fontWeight: '800', color: theme.text, flex: 1, textAlign: 'center' },
  menuBtn: { padding: 8, marginRight: 10 },
  avatarContainer: { shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 8, elevation: 2 },
  avatar: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: theme.card },

  // SIDEBAR
  modalOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.3)', zIndex: 10 },
  sidebarHeader: { alignItems: 'center', marginBottom: 20, marginTop: 40 },
  sidebarAvatar: { width: 80, height: 80, borderRadius: 40, borderWidth: 3, borderColor: theme.inputBg, marginBottom: 10 },
  sidebarName: { fontSize: 18, fontWeight: 'bold', color: theme.text },
  sidebarEmail: { fontSize: 13, color: theme.subText },
  sidebarLabel: { color: theme.subText, fontSize: 12, fontWeight: '700', marginBottom: 10, marginTop: 10, letterSpacing: 0.5 },
  catItem: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12, marginBottom: 4 },
  catItemSelected: { backgroundColor: '#EFF6FF' },
  catText: { color: theme.subText, marginLeft: 12, fontSize: 16, flex: 1, fontWeight: '500' },
  catTextSelected: { color: theme.primary, fontWeight: '700' },
  countBadge: { backgroundColor: theme.inputBg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  countText: { color: theme.subText, fontSize: 12, fontWeight: '600' },
  divider: { height: 1, backgroundColor: theme.border, marginVertical: 15 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12, backgroundColor: '#FEF2F2' },
  logoutText: { color: theme.danger, fontWeight: '600', marginLeft: 10 },

  // TODOS
  listContent: { padding: 20, paddingBottom: 120 },
  todoItem: { backgroundColor: theme.card, borderRadius: 16, padding: 16, marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: theme.border, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  todoContent: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  todoText: { fontSize: 16, color: theme.text, marginLeft: 12, fontWeight: '500' },
  todoCategory: { fontSize: 10, color: theme.primary, marginTop: 4, textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: '600', marginRight: 10 },
  todoTextDone: { color: theme.subText, textDecorationLine: 'line-through' },
  deleteBtn: { padding: 8, backgroundColor: '#FEF2F2', borderRadius: 8 },
  emptyState: { alignItems: 'center', marginTop: 60, opacity: 0.6 },
  emptyText: { color: theme.subText, marginTop: 12, fontSize: 16 },

  // INPUT BAR
  inputWrapper: { position: 'absolute', bottom: 0, width: '100%', padding: 20, backgroundColor: theme.bg },
  inputBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.card, borderRadius: 32, padding: 6, borderWidth: 1, borderColor: theme.border, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 10, elevation: 5 },
  inputBarText: { flex: 1, color: theme.text, fontSize: 16, paddingHorizontal: 12, paddingVertical: 12 },
  addBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: theme.primary, justifyContent: 'center', alignItems: 'center' },
});
