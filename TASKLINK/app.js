// TaskLink - University of Mysore Task Exchange Platform
// Modern JavaScript with Firebase Authentication & Realtime Database

// Firebase Configuration (User needs to replace with their config)
const firebaseConfig = {
  apiKey: "AIzaSyB9_HAe0maMlSJfupja_w76bhzf4aAOEyY",
  authDomain: "tasklink-7ea29.firebaseapp.com",
  databaseURL: "https://tasklink-7ea29-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "tasklink-7ea29",
  storageBucket: "tasklink-7ea29.firebasestorage.app",
  messagingSenderId: "770864046487",
  appId: "1:770864046487:web:e63dd23f69e1a0b029a4d2",
  measurementId: "G-1WPSP4MVWG"
};
class TaskLinkApp {
  constructor() {
    this.state = {
      currentView: 'home', // 'home', 'post', 'browse', 'my-tasks', 'about'
      tasks: [],
      userTasks: [], // Tasks posted by current user with pings
      loading: false,
      user: null, // Current authenticated user
      firebaseInitialized: false,
      stats: { totalTasks: 0, activeUsers: 0 },
      filters: { category: 'all', sortBy: 'latest' },
      formData: {
        title: '',
        category: 'Academic',
        description: '',
        budget: '',
        deadline: '',
        posterName: '',
        posterContact: ''
      }
    };
    
    // Firebase instances
    this.auth = null;
    this.database = null;
    this.googleProvider = null;
    
    this.categories = [
      { name: 'Academic', icon: '📚', color: '#3b82f6' },
      { name: 'Creative', icon: '🎨', color: '#8b5cf6' },
      { name: 'Delivery', icon: '🚚', color: '#10b981' },
      { name: 'Technical', icon: '💻', color: '#f59e0b' },
      { name: 'Other', icon: '✨', color: '#6366f1' }
    ];
    
    this.init();
  }

  // Initialize the application
  async init() {
    try {
      await this.initializeFirebase();
      this.setupAuthStateListener();
      this.setupRealtimeListeners();
    } catch (error) {
      console.log('Firebase not configured, showing setup instructions');
      this.showFirebaseSetupInstructions();
    }
    
    this.showWelcomeModal();
    this.render();
    this.addSampleTasks();
    this.startStatsCounter();
    
    // Check for hash navigation
    this.handleHashChange();
    window.addEventListener('hashchange', () => this.handleHashChange());
  }
  
  // Initialize Firebase
  async initializeFirebase() {
    if (!window.firebase) {
      throw new Error('Firebase SDK not loaded');
    }
    
    if (firebaseConfig.apiKey === 'YOUR_API_KEY') {
      throw new Error('Firebase not configured');
    }
    
    // Initialize Firebase
    firebase.initializeApp(firebaseConfig);
    this.auth = firebase.auth();
    this.database = firebase.database();
    this.googleProvider = new firebase.auth.GoogleAuthProvider();
    
    this.setState({ firebaseInitialized: true });
  }
  
  // Setup Firebase Auth State Listener
  setupAuthStateListener() {
    if (!this.auth) return;
    
    this.auth.onAuthStateChanged((user) => {
      if (user) {
        // User signed in
        this.setState({ 
          user: {
            uid: user.uid,
            name: user.displayName,
            email: user.email,
            photo: user.photoURL
          },
          formData: {
            ...this.state.formData,
            posterName: user.displayName || '',
            posterContact: user.email || ''
          }
        });
        this.setupUserTasksListener();
        this.showToast(`Welcome back, ${user.displayName}! 🎉`, 'success');
      } else {
        // User signed out
        this.setState({ 
          user: null,
          userTasks: [],
          formData: {
            ...this.state.formData,
            posterName: '',
            posterContact: ''
          }
        });
      }
    });
  }
  
  // Setup Firebase Realtime Database listeners
  setupRealtimeListeners() {
    if (!this.database) return;
    
    // Listen for new tasks (only open and in-progress for browse page)
    this.database.ref('tasks').on('value', (snapshot) => {
      const tasksData = snapshot.val();
      if (tasksData) {
        const tasks = Object.values(tasksData).filter(task => 
          task.status === 'open' || task.status === 'in-progress' || !task.status
        );
        this.setState({ tasks });
      } else {
        this.setState({ tasks: [] });
      }
    });
    
    // Setup user tasks listener when user signs in
    this.setupUserTasksListener();
  }
  
  // Setup listener for user's posted tasks with pings
  setupUserTasksListener() {
    if (!this.database || !this.state.user) return;
    
    this.database.ref('tasks').orderByChild('posterUid').equalTo(this.state.user.uid)
      .on('value', (snapshot) => {
        const userTasksData = snapshot.val();
        if (userTasksData) {
          const userTasks = Object.values(userTasksData);
          
          // Load pings for each user task
          const tasksWithPings = [];
          let loadedCount = 0;
          
          userTasks.forEach((task) => {
            this.database.ref(`pings/${task.id}`).on('value', (pingsSnapshot) => {
              const pingsData = pingsSnapshot.val();
              const pings = pingsData ? Object.values(pingsData) : [];
              
              task.pings = pings;
              tasksWithPings.push(task);
              loadedCount++;
              
              if (loadedCount === userTasks.length) {
                this.setState({ userTasks: tasksWithPings });
              }
            });
          });
          
          if (userTasks.length === 0) {
            this.setState({ userTasks: [] });
          }
        } else {
          this.setState({ userTasks: [] });
        }
      });
  }
  
  // Show welcome modal for first-time visitors
  showWelcomeModal() {
    // Using session variable for sandboxed environment
    if (!window.hasVisitedTaskLink) {
      setTimeout(() => {
        const modalElement = document.getElementById('welcomeModal');
        if (modalElement && typeof bootstrap !== 'undefined') {
          const modal = new bootstrap.Modal(modalElement);
          modal.show();
          window.hasVisitedTaskLink = true;
        }
      }, 1500);
    }
  }
  
  // Show Firebase setup instructions
  showFirebaseSetupInstructions() {
    const instructions = {
      title: "Firebase Setup Required",
      steps: [
        { step: 1, title: "Create Firebase Project", description: "Go to console.firebase.google.com and create new project" },
        { step: 2, title: "Enable Google Authentication", description: "Go to Authentication > Sign-in method > Enable Google" },
        { step: 3, title: "Enable Realtime Database", description: "Go to Realtime Database > Create Database > Start in test mode" },
        { step: 4, title: "Get Firebase Config", description: "Project Settings > Your apps > Web app > Copy config" },
        { step: 5, title: "Add Config to Code", description: "Replace firebaseConfig in the JavaScript code" }
      ]
    };
    
    this.setState({ firebaseSetupInstructions: instructions });
  }
  
  // Google Sign In
  signInWithGoogle = async () => {
    if (!this.auth || !this.googleProvider) {
      this.showToast('Firebase not initialized', 'error');
      return;
    }
    
    try {
      this.setState({ loading: true });
      const result = await this.auth.signInWithPopup(this.googleProvider);
      const user = result.user;
      this.showToast(`Welcome ${user.displayName}! 🎉`, 'success');
    } catch (error) {
      console.error('Sign in failed:', error);
      this.showToast('Sign in failed: ' + error.message, 'error');
    } finally {
      this.setState({ loading: false });
    }
  }
  
  // Sign Out
  signOut = async () => {
    if (!this.auth) return;
    
    try {
      await this.auth.signOut();
      this.showToast('Signed out successfully', 'info');
    } catch (error) {
      console.error('Sign out failed:', error);
      this.showToast('Sign out failed', 'error');
    }
  }
  
  // Handle task posted from other tabs
  handleTaskPosted(task) {
    if (!this.state.tasks.find(t => t.id === task.id)) {
      this.state.tasks = [...this.state.tasks, task];
      this.renderIfNeeded();
    }
  }
  
  // Handle ping received from other tabs
  handlePingReceived(ping) {
    const taskIndex = this.state.tasks.findIndex(t => t.id === ping.taskId);
    if (taskIndex !== -1) {
      this.state.tasks[taskIndex].pings = [...(this.state.tasks[taskIndex].pings || []), ping];
      this.renderIfNeeded();
    }
  }
  
  // Handle browser navigation
  handleHashChange() {
    const hash = window.location.hash.slice(1);
    if (hash && ['home', 'post', 'browse', 'my-tasks', 'about'].includes(hash)) {
      this.setState({ currentView: hash });
    }
  }

  // Add sample tasks for demonstration
  addSampleTasks() {
    const sampleTasks = [
      {
        id: 'sample1',
        title: "Design poster for college fest",
        category: "Creative",
        description: "Need a creative A3 poster design for our upcoming college cultural festival. Should be vibrant and eye-catching.",
        budget: 500,
        deadline: "2025-11-15",
        posterName: "Rahul Kumar",
        posterContact: "rahul.kumar@example.com",
        status: "open",
        postedAt: Date.now() - 86400000, // 1 day ago
        pings: []
      },
      {
        id: 'sample2',
        title: "Python assignment help",
        category: "Academic",
        description: "Need assistance with data structures assignment involving linked lists and trees. Due next week.",
        budget: 800,
        deadline: "2025-11-01",
        posterName: "Priya Sharma",
        posterContact: "priya.s@example.com",
        status: "open",
        postedAt: Date.now() - 43200000, // 12 hours ago
        pings: []
      },
      {
        id: 'sample3',
        title: "Deliver notes to hostel",
        category: "Delivery",
        description: "Quick delivery of class notes from Crawford Hall to Kukkarahalli hostel.",
        budget: 50,
        deadline: "2025-10-25",
        posterName: "Amit Patel",
        posterContact: "9876543210",
        status: "open",
        postedAt: Date.now() - 21600000, // 6 hours ago
        pings: []
      },
      {
        id: 'sample4',
        title: "Website bug fixing",
        category: "Technical",
        description: "Fix responsive design issues on a personal portfolio website. HTML/CSS knowledge required.",
        budget: 1000,
        deadline: "2025-11-10",
        posterName: "Sneha Reddy",
        posterContact: "sneha.reddy@example.com",
        status: "open",
        postedAt: Date.now() - 3600000, // 1 hour ago
        pings: []
      }
    ];
    
    // Only add if no tasks exist
    if (this.state.tasks.length === 0) {
      this.state.tasks = sampleTasks;
      this.saveToStorage();
      this.renderIfNeeded();
    }
  }
  
  // Start animated statistics counter
  startStatsCounter() {
    this.setState({ 
      stats: { 
        totalTasks: this.state.tasks.length + 142, 
        activeUsers: 1250 + Math.floor(Math.random() * 50) 
      } 
    });
    
    // Update stats periodically
    setInterval(() => {
      this.setState({
        stats: {
          totalTasks: this.state.tasks.length + 142 + Math.floor(Math.random() * 5),
          activeUsers: 1250 + Math.floor(Math.random() * 100)
        }
      });
    }, 30000); // Update every 30 seconds
  }

  // State management - optimized to prevent infinite loops
  setState(newState) {
    const hasChanges = Object.keys(newState).some(key => 
      JSON.stringify(this.state[key]) !== JSON.stringify(newState[key])
    );
    
    if (hasChanges) {
      this.state = { ...this.state, ...newState };
      
      // Debounced render to prevent excessive updates
      if (this.renderTimeout) {
        clearTimeout(this.renderTimeout);
      }
      this.renderTimeout = setTimeout(() => {
        this.render();
        this.saveToStorage();
      }, 50);
    }
  }
  
  // Render only if necessary
  renderIfNeeded() {
    if (this.renderTimeout) {
      clearTimeout(this.renderTimeout);
    }
    this.renderTimeout = setTimeout(() => {
      this.render();
    }, 100);
  }

  // Event handlers
  handleViewChange = (view) => {
    this.setState({ currentView: view });
    window.location.hash = view;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Debounced input handler to prevent excessive re-renders
  handleInputChange = (field, value) => {
    // Update state immediately for UI responsiveness
    this.state.formData[field] = value;
    
    // Debounced state update to prevent performance issues
    if (this.inputTimeout) {
      clearTimeout(this.inputTimeout);
    }
    this.inputTimeout = setTimeout(() => {
      this.setState({
        formData: {
          ...this.state.formData,
          [field]: value
        }
      });
    }, 300);
  }

  handleSubmitTask = async (e) => {
    e.preventDefault();
    
    // Check if user is authenticated
    if (!this.state.user) {
      this.showToast('Please sign in to post tasks', 'error');
      return;
    }
    
    const { formData, user } = this.state;
    
    // Form validation
    if (!formData.title.trim() || !formData.description.trim() || 
        !formData.budget || !formData.deadline) {
      this.showToast('Please fill in all fields', 'error');
      return;
    }

    if (formData.budget <= 0) {
      this.showToast('Budget must be greater than 0', 'error');
      return;
    }

    this.setState({ loading: true });

    try {
      // Create new task
      const newTask = {
        title: formData.title.trim(),
        category: formData.category,
        description: formData.description.trim(),
        budget: parseInt(formData.budget),
        deadline: formData.deadline,
        posterUid: user.uid,
        posterName: user.name,
        posterEmail: user.email,
        posterPhoto: user.photo,
        status: 'open',
        createdAt: Date.now()
      };
      
      // Save to Firebase
      if (this.database) {
        const taskRef = this.database.ref('tasks').push();
        await taskRef.set({ ...newTask, id: taskRef.key });
      }

      // Reset form
      this.setState({
        formData: {
          title: '',
          category: 'Academic',
          description: '',
          budget: '',
          deadline: '',
          posterName: user.name,
          posterContact: user.email
        },
        loading: false
      });

      this.showToast('Task posted successfully! 🎉', 'success');
      
    } catch (error) {
      console.error('Error posting task:', error);
      this.showToast('Error posting task. Please try again.', 'error');
      this.setState({ loading: false });
    }
  }

  handlePingTask = (task) => {
    // Show ping modal
    this.showPingModal(task);
  }
  
  showPingModal = (task) => {
    if (!this.state.user) {
      this.showToast('Please sign in to send pings', 'error');
      return;
    }
    
    const { user } = this.state;
    const modalHtml = `
      <div class="modal fade ping-modal" id="pingModal" tabindex="-1">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">
                <i class="fas fa-paper-plane me-2"></i>Send Ping to ${task.posterName}
              </h5>
              <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
            </div>
            <div class="modal-body">
              <div class="alert alert-info">
                <i class="fas fa-info-circle me-2"></i>
                Your information will be shared with the task poster so they can contact you
              </div>
              <div class="mb-3">
                <label class="form-label">Your Name *</label>
                <input type="text" class="form-control" id="pingName" value="${user.name || ''}" readonly>
              </div>
              <div class="mb-3">
                <label class="form-label">Your Email *</label>
                <input type="email" class="form-control" id="pingEmail" value="${user.email || ''}" readonly>
              </div>
              <div class="mb-3">
                <label class="form-label">Your Phone Number *</label>
                <input type="tel" class="form-control" id="pingPhone" placeholder="+91 98765 43210" required>
                <small class="text-muted">Used by task poster to contact you directly</small>
              </div>
              <div class="mb-3">
                <label class="form-label">Why are you suitable for this task? *</label>
                <textarea class="form-control" id="pingMessage" rows="4" placeholder="Briefly explain your experience, availability, and why you're the right fit..." required></textarea>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
              <button type="button" class="btn btn-primary" onclick="app.submitPing('${task.id}')">
                <i class="fas fa-paper-plane me-2"></i>Send Ping
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
    
    // Remove existing modal
    const existingModal = document.getElementById('pingModal');
    if (existingModal) existingModal.remove();
    
    // Add new modal
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    const modal = new bootstrap.Modal(document.getElementById('pingModal'));
    modal.show();
  }
  
  submitPing = async (taskId) => {
    // Check if user is authenticated
    if (!this.state.user) {
      this.showToast('Please sign in to send pings', 'error');
      return;
    }
    
    const name = document.getElementById('pingName').value.trim();
    const email = document.getElementById('pingEmail').value.trim();
    const phone = document.getElementById('pingPhone').value.trim();
    const message = document.getElementById('pingMessage').value.trim();
    
    if (!name || !email || !phone || !message) {
      this.showToast('Please fill in all fields', 'error');
      return;
    }
    
    const { user } = this.state;
    
    const ping = {
      taskId: taskId,
      workerUid: user.uid,
      workerName: name,
      workerEmail: email,
      workerPhone: phone,
      workerPhoto: user.photo || '',
      message: message,
      timestamp: Date.now()
    };
    
    try {
      // Save ping to Firebase under /pings/{taskId}/{pingId}
      if (this.database) {
        const pingRef = this.database.ref(`pings/${taskId}`).push();
        await pingRef.set({ ...ping, id: pingRef.key });
      }
      
      // Close modal
      const modal = bootstrap.Modal.getInstance(document.getElementById('pingModal'));
      modal.hide();
      
      this.showToast('Ping sent successfully! 🚀', 'success');
      
    } catch (error) {
      console.error('Error sending ping:', error);
      this.showToast('Error sending ping. Please try again.', 'error');
    }
  }

  // Show Bootstrap toast notification
  showToast = (message, type = 'info') => {
    const toastId = 'toast-' + Date.now();
    const iconMap = {
      success: 'fas fa-check-circle',
      error: 'fas fa-exclamation-triangle',
      info: 'fas fa-info-circle'
    };
    
    const toastHtml = `
      <div id="${toastId}" class="toast toast-${type}" role="alert">
        <div class="toast-body d-flex align-items-center">
          <i class="${iconMap[type]} me-2"></i>
          <span>${message}</span>
          <button type="button" class="btn-close btn-close-white ms-auto" data-bs-dismiss="toast"></button>
        </div>
      </div>
    `;
    
    document.getElementById('toastContainer').insertAdjacentHTML('beforeend', toastHtml);
    const toast = new bootstrap.Toast(document.getElementById(toastId));
    toast.show();
    
    // Remove toast element after it's hidden
    document.getElementById(toastId).addEventListener('hidden.bs.toast', () => {
      document.getElementById(toastId).remove();
    });
  }

  // Format currency (keeping for backward compatibility)
  formatCurrency(amount) {
    return `₹${amount.toLocaleString('en-IN')}`;
  }

  // Format date
  formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  }

  // Update task status with confirmation
  updateTaskStatus = async (taskId, newStatus) => {
    if (!this.state.user) {
      this.showToast('Please sign in to update task status', 'error');
      return;
    }

    const confirmMessages = {
      'in-progress': 'Mark this task as In Progress? You can still receive pings.',
      'closed': 'Close this task? It will be hidden from Browse page and no new pings will be accepted.',
      'completed': 'Mark this task as Completed? It will be hidden from Browse page.',
      'open': 'Reopen this task? It will be visible again on Browse page.'
    };

    if (!confirm(confirmMessages[newStatus])) {
      return;
    }

    try {
      if (this.database) {
        await this.database.ref(`tasks/${taskId}/status`).set(newStatus);
      }
      
      const statusMessages = {
        'in-progress': '✓ Task marked as In Progress',
        'closed': '✓ Task closed successfully',
        'completed': '✓ Task marked as Completed',
        'open': '✓ Task reopened'
      };
      
      this.showToast(statusMessages[newStatus], 'success');
    } catch (error) {
      console.error('Error updating status:', error);
      this.showToast('Failed to update status: ' + error.message, 'error');
    }
  }

  // Get status badge HTML
  getStatusBadge(status) {
    const badges = {
      'open': '<span class="badge bg-success"><i class="fas fa-circle"></i> Open</span>',
      'in-progress': '<span class="badge bg-warning text-dark"><i class="fas fa-hourglass-half"></i> In Progress</span>',
      'closed': '<span class="badge bg-danger"><i class="fas fa-times-circle"></i> Closed</span>',
      'completed': '<span class="badge bg-primary"><i class="fas fa-check-circle"></i> Completed</span>'
    };
    return badges[status] || badges['open'];
  }

  // Render status control buttons
  renderStatusButtons(task) {
    const status = task.status || 'open';
    
    if (status === 'open') {
      return `
        <button onclick="app.updateTaskStatus('${task.id}', 'in-progress')" class="btn btn-warning btn-sm me-2">
          <i class="fas fa-hourglass-half"></i> Mark In Progress
        </button>
        <button onclick="app.updateTaskStatus('${task.id}', 'completed')" class="btn btn-success btn-sm me-2">
          <i class="fas fa-check-circle"></i> Mark Completed
        </button>
        <button onclick="app.updateTaskStatus('${task.id}', 'closed')" class="btn btn-danger btn-sm">
          <i class="fas fa-times-circle"></i> Close Task
        </button>
      `;
    } else if (status === 'in-progress') {
      return `
        <button onclick="app.updateTaskStatus('${task.id}', 'completed')" class="btn btn-success btn-sm me-2">
          <i class="fas fa-check-circle"></i> Mark Completed
        </button>
        <button onclick="app.updateTaskStatus('${task.id}', 'closed')" class="btn btn-danger btn-sm me-2">
          <i class="fas fa-times-circle"></i> Close Task
        </button>
        <button onclick="app.updateTaskStatus('${task.id}', 'open')" class="btn btn-secondary btn-sm">
          <i class="fas fa-undo"></i> Back to Open
        </button>
      `;
    } else if (status === 'closed' || status === 'completed') {
      return `
        <button onclick="app.updateTaskStatus('${task.id}', 'open')" class="btn btn-primary btn-sm me-2">
          <i class="fas fa-redo"></i> Reopen Task
        </button>
        <span class="text-muted ms-2">
          <i class="fas fa-info-circle"></i> This task is ${status}. Reopen to make it visible on Browse page.
        </span>
      `;
    }
  }

  // Get minimum date for deadline (today)
  getMinDate() {
    const today = new Date();
    return today.toISOString().split('T')[0];
  }
  
  // Calculate time until deadline
  getTimeUntilDeadline(deadline) {
    const now = new Date();
    const deadlineDate = new Date(deadline);
    const diff = deadlineDate - now;
    
    if (diff <= 0) return 'Expired';
    
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    
    if (days > 0) return `${days}d ${hours}h left`;
    return `${hours}h left`;
  }
  
  // Get filtered and sorted tasks
  getFilteredTasks() {
    let filtered = [...this.state.tasks];
    
    // Filter by category
    if (this.state.filters.category !== 'all') {
      filtered = filtered.filter(task => task.category === this.state.filters.category);
    }
    
    // Sort tasks
    switch (this.state.filters.sortBy) {
      case 'budget-high':
        filtered.sort((a, b) => b.budget - a.budget);
        break;
      case 'budget-low':
        filtered.sort((a, b) => a.budget - b.budget);
        break;
      case 'deadline':
        filtered.sort((a, b) => new Date(a.deadline) - new Date(b.deadline));
        break;
      default: // latest
        filtered.sort((a, b) => b.postedAt - a.postedAt);
    }
    
    return filtered;
  }
  
  // Handle filter changes
  handleFilterChange = (filterType, value) => {
    // Immediate UI update
    this.state.filters[filterType] = value;
    
    // Debounced state update
    if (this.filterTimeout) {
      clearTimeout(this.filterTimeout);
    }
    this.filterTimeout = setTimeout(() => {
      this.setState({
        filters: {
          ...this.state.filters,
          [filterType]: value
        }
      });
    }, 100);
  }

  // Render navigation with authentication
  renderNavbar() {
    const { currentView, user, loading, firebaseInitialized } = this.state;
    
    return `
      <nav class="navbar navbar-expand-lg fixed-top">
        <div class="container">
          <a class="navbar-brand" href="#home" onclick="app.handleViewChange('home')">
            <img src="https://user-gen-media-assets.s3.amazonaws.com/seedream_images/bb5a22d3-5745-4f59-ac2b-8301344d7d1c.png" alt="TaskLink Logo">
            TaskLink
          </a>
          
          <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#navbarNav">
            <span class="navbar-toggler-icon"></span>
          </button>
          
          <div class="collapse navbar-collapse" id="navbarNav">
            <ul class="navbar-nav me-auto">
              <li class="nav-item">
                <a class="nav-link ${currentView === 'home' ? 'active' : ''}" href="#home" onclick="app.handleViewChange('home')">Home</a>
              </li>
              <li class="nav-item">
                <a class="nav-link ${currentView === 'browse' ? 'active' : ''}" href="#browse" onclick="app.handleViewChange('browse')">Browse Tasks</a>
              </li>
              ${user ? `
                <li class="nav-item">
                  <a class="nav-link ${currentView === 'my-tasks' ? 'active' : ''}" href="#my-tasks" onclick="app.handleViewChange('my-tasks')">My Tasks</a>
                </li>
              ` : ''}
              <li class="nav-item">
                <a class="nav-link ${currentView === 'post' ? 'active' : ''}" href="#post" onclick="app.handleViewChange('post')">Post Task</a>
              </li>
              <li class="nav-item">
                <a class="nav-link ${currentView === 'about' ? 'active' : ''}" href="#about" onclick="app.handleViewChange('about')">About</a>
              </li>
            </ul>
            
            <div class="navbar-nav ms-auto">
              ${firebaseInitialized ? (
                user ? `
                  <div class="nav-item dropdown">
                    <a class="nav-link dropdown-toggle d-flex align-items-center" href="#" role="button" data-bs-toggle="dropdown">
                      ${user.photo ? `<img src="${user.photo}" alt="${user.name}" class="rounded-circle me-2" style="width: 32px; height: 32px;">` : '<i class="fas fa-user me-2"></i>'}
                      ${user.name}
                    </a>
                    <ul class="dropdown-menu dropdown-menu-end">
                      <li><span class="dropdown-item-text text-muted">${user.email}</span></li>
                      <li><hr class="dropdown-divider"></li>
                      <li><a class="dropdown-item" href="#" onclick="app.signOut()"><i class="fas fa-sign-out-alt me-2"></i>Sign Out</a></li>
                    </ul>
                  </div>
                ` : `
                  <button class="btn btn-primary" onclick="app.signInWithGoogle()" ${loading ? 'disabled' : ''}>
                    ${loading ? '<span class="loading-spinner me-2"></span>' : '<i class="fab fa-google me-2"></i>'}
                    Sign in with Google
                  </button>
                `
              ) : `
                <div class="nav-item">
                  <span class="navbar-text text-warning">
                    <i class="fas fa-exclamation-triangle me-2"></i>Setup Required
                  </span>
                </div>
              `}
            </div>
          </div>
        </div>
      </nav>
    `;
  }

  // Render Firebase setup instructions
  renderFirebaseSetup() {
    return `
      <div style="margin-top: 100px;" class="container">
        <div class="row justify-content-center">
          <div class="col-lg-8">
            <div class="text-center text-white mb-5">
              <i class="fas fa-cog fa-4x text-warning mb-3"></i>
              <h1>Firebase Setup Required</h1>
              <p class="lead">Configure Firebase to enable real-time authentication and sync</p>
            </div>
            
            <div class="glass-card p-5 mb-4">
              <h3 class="mb-4">
                <i class="fas fa-list-ol me-2"></i>Setup Steps
              </h3>
              
              <div class="row">
                <div class="col-md-6 mb-4">
                  <div class="glass-card p-4 h-100">
                    <h5 class="text-primary mb-3">
                      <span class="badge bg-primary me-2">1</span>Create Firebase Project
                    </h5>
                    <p>Go to <a href="https://console.firebase.google.com" target="_blank" class="text-primary">console.firebase.google.com</a> and create a new project</p>
                  </div>
                </div>
                
                <div class="col-md-6 mb-4">
                  <div class="glass-card p-4 h-100">
                    <h5 class="text-success mb-3">
                      <span class="badge bg-success me-2">2</span>Enable Google Auth
                    </h5>
                    <p>Go to Authentication → Sign-in method → Enable Google provider</p>
                  </div>
                </div>
                
                <div class="col-md-6 mb-4">
                  <div class="glass-card p-4 h-100">
                    <h5 class="text-info mb-3">
                      <span class="badge bg-info me-2">3</span>Enable Realtime Database
                    </h5>
                    <p>Go to Realtime Database → Create Database → Start in test mode</p>
                  </div>
                </div>
                
                <div class="col-md-6 mb-4">
                  <div class="glass-card p-4 h-100">
                    <h5 class="text-warning mb-3">
                      <span class="badge bg-warning me-2">4</span>Get Config & Update Code
                    </h5>
                    <p>Project Settings → Your apps → Web app → Copy config and replace in JavaScript</p>
                  </div>
                </div>
              </div>
            </div>
            
            <div class="glass-card p-4">
              <h5 class="mb-3">
                <i class="fas fa-code me-2"></i>Configuration Example
              </h5>
              <pre class="bg-dark p-3 rounded"><code style="color: #00ff88;">const firebaseConfig = {
  apiKey: "your-api-key",
  authDomain: "your-project.firebaseapp.com",
  databaseURL: "https://your-project.firebaseio.com",
  projectId: "your-project-id",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "your-app-id"
};</code></pre>
            </div>
          </div>
        </div>
      </div>
    `;
  }
  
  // Render home page
  renderHomePage() {
    const { stats, user, firebaseInitialized } = this.state;
    
    if (!firebaseInitialized) {
      return this.renderFirebaseSetup();
    }
    
    return `
      <div class="hero-section">
        <div class="container">
          <div class="row justify-content-center">
            <div class="col-lg-10">
              <div class="hero-content">
                <h1 class="hero-title">TaskLink</h1>
                <p class="hero-subtitle">Where University Tasks Get Done</p>
                <p class="lead mb-4">Post tasks, earn money, build community at University of Mysore</p>
                
                <div class="hero-buttons">
                  ${user ? `
                    <button class="btn btn-hero btn-hero-primary btn-lg" onclick="app.handleViewChange('post')">
                      <i class="fas fa-plus me-2"></i>Post a Task
                    </button>
                    <button class="btn btn-hero btn-hero-secondary btn-lg" onclick="app.handleViewChange('my-tasks')">
                      <i class="fas fa-list me-2"></i>My Tasks
                    </button>
                  ` : `
                    <button class="btn btn-hero btn-hero-primary btn-lg" onclick="app.signInWithGoogle()">
                      <i class="fab fa-google me-2"></i>Sign in to Post Tasks
                    </button>
                    <button class="btn btn-hero btn-hero-secondary btn-lg" onclick="app.handleViewChange('browse')">
                      <i class="fas fa-search me-2"></i>Browse Tasks
                    </button>
                  `}
                </div>
                
                ${user ? `
                  <div class="mt-4 p-4 rounded" style="background: rgba(74, 144, 226, 0.1); border: 1px solid rgba(74, 144, 226, 0.3);">
                    <div class="d-flex align-items-center justify-content-center">
                      ${user.photo ? `<img src="${user.photo}" alt="${user.name}" class="rounded-circle me-3" style="width: 48px; height: 48px;">` : ''}
                      <div class="text-center">
                        <h5 class="mb-1">Welcome back, ${user.name}!</h5>
                        <p class="mb-0 opacity-75">${user.email}</p>
                      </div>
                    </div>
                  </div>
                ` : `
                  <div class="mt-4 p-4 rounded" style="background: rgba(245, 158, 11, 0.1); border: 1px solid rgba(245, 158, 11, 0.3);">
                    <p class="mb-0 text-center">
                      <i class="fas fa-info-circle me-2"></i>
                      Sign in with your Google account to post tasks and send pings
                    </p>
                  </div>
                `}
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Stats Section -->
      <div class="container">
        <div class="stats-section">
          <div class="row text-center">
            <div class="col-md-4">
              <div class="stat-item">
                <span class="stat-number">${stats.totalTasks}</span>
                <span class="stat-label">Total Tasks</span>
              </div>
            </div>
            <div class="col-md-4">
              <div class="stat-item">
                <span class="stat-number">${stats.activeUsers}</span>
                <span class="stat-label">Active Users</span>
              </div>
            </div>
            <div class="col-md-4">
              <div class="stat-item">
                <span class="stat-number">24/7</span>
                <span class="stat-label">Available</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Features Section -->
      <div class="features-section">
        <div class="container">
          <div class="row">
            <div class="col-md-4 mb-4">
              <div class="feature-card">
                <div class="feature-icon">⚡</div>
                <h4>Real-time Updates</h4>
                <p>Tasks and pings sync instantly across all devices</p>
              </div>
            </div>
            <div class="col-md-4 mb-4">
              <div class="feature-card">
                <div class="feature-icon">🔓</div>
                <h4>No Login Required</h4>
                <p>Start using immediately without account creation</p>
              </div>
            </div>
            <div class="col-md-4 mb-4">
              <div class="feature-card">
                <div class="feature-icon">🔒</div>
                <h4>Secure Pinging</h4>
                <p>Your contact info is only shared when you choose</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // Render post task page
  renderPostPage() {
    const { formData, userTasks, loading } = this.state;
    
    return `
      <div style="margin-top: 100px;" class="container">
        <div class="row justify-content-center">
          <div class="col-lg-8">
            <div class="glass-card p-4 mb-5">
              <h2 class="text-center mb-4" style="color: var(--primary-color);">
                <i class="fas fa-plus-circle me-2"></i>Post a New Task
              </h2>
              
              ${!this.state.user ? `
                <div class="alert alert-warning text-center mb-4">
                  <i class="fas fa-exclamation-triangle me-2"></i>
                  <strong>Authentication Required</strong><br>
                  Please sign in with Google to post tasks
                  <br><br>
                  <button class="btn btn-primary" onclick="app.signInWithGoogle()">
                    <i class="fab fa-google me-2"></i>Sign in with Google
                  </button>
                </div>
              ` : ''}
              
              <form id="task-form" ${!this.state.user ? 'style="opacity: 0.5; pointer-events: none;"' : ''}>
                <div class="row">
                  <div class="col-md-6 mb-3">
                    <label class="form-label" for="title">
                      <i class="fas fa-edit me-1"></i>Task Title *
                    </label>
                    <input type="text" id="title" class="form-control" value="${formData.title}" placeholder="e.g., Design a poster for college fest" required>
                  </div>
                  
                  <div class="col-md-6 mb-3">
                    <label class="form-label" for="category">
                      <i class="fas fa-tags me-1"></i>Category *
                    </label>
                    <select id="category" class="form-control" required>
                      ${this.categories.map(cat => `
                        <option value="${cat.name}" ${formData.category === cat.name ? 'selected' : ''}>
                          ${cat.icon} ${cat.name}
                        </option>
                      `).join('')}
                    </select>
                  </div>
                </div>
                
                <div class="mb-3">
                  <label class="form-label" for="description">
                    <i class="fas fa-align-left me-1"></i>Task Description *
                  </label>
                  <textarea id="description" class="form-control" rows="4" placeholder="Describe your task requirements in detail..." required>${formData.description}</textarea>
                </div>
                
                <div class="row">
                  <div class="col-md-4 mb-3">
                    <label class="form-label" for="budget">
                      <i class="fas fa-rupee-sign me-1"></i>Budget (₹) *
                    </label>
                    <input type="number" id="budget" class="form-control" value="${formData.budget}" min="1" placeholder="Amount" required>
                  </div>
                  
                  <div class="col-md-4 mb-3">
                    <label class="form-label" for="deadline">
                      <i class="fas fa-calendar me-1"></i>Deadline *
                    </label>
                    <input type="date" id="deadline" class="form-control" value="${formData.deadline}" min="${this.getMinDate()}" required>
                  </div>
                  
                  <div class="col-md-4 mb-3">
                    <label class="form-label" for="posterName">
                      <i class="fas fa-user me-1"></i>Your Name *
                    </label>
                    <input type="text" id="posterName" class="form-control" value="${formData.posterName}" placeholder="Full name" required>
                  </div>
                </div>
                
                <div class="mb-4">
                  <label class="form-label" for="posterContact">
                    <i class="fas fa-phone me-1"></i>Your Contact (Hidden from public) *
                  </label>
                  <input type="text" id="posterContact" class="form-control" value="${formData.posterContact}" placeholder="WhatsApp number or email" required>
                  <small class="text-muted">Only visible to workers you accept</small>
                </div>
                
                <button type="submit" class="btn btn-primary btn-lg w-100" ${loading ? 'disabled' : ''}>
                  ${loading ? '<span class="loading-spinner me-2"></span>Posting...' : '<i class="fas fa-paper-plane me-2"></i>Post Task'}
                </button>
              </form>
            </div>
            
            ${(this.state.user && userTasks.length > 0) ? `
              <h3 class="text-white mb-4">
                <i class="fas fa-list me-2"></i>Your Posted Tasks (${userTasks.length})
              </h3>
              <div class="row">
                ${userTasks.map(task => {
                  const pingsCount = task.pings ? Object.keys(task.pings).length : 0;
                  return `
                  <div class="col-md-6 mb-4">
                    <div class="modern-task-card">
                      <div class="p-4">
                        <div class="d-flex justify-content-between align-items-start mb-3">
                          <div class="task-category-badge category-${task.category.toLowerCase()}">
                            ${this.categories.find(c => c.name === task.category)?.icon || '✨'} ${task.category}
                          </div>
                          ${this.getStatusBadge(task.status || 'open')}
                        </div>
                        <h5>${task.title}</h5>
                        <p class="text-muted">${task.description.substring(0, 100)}${task.description.length > 100 ? '...' : ''}</p>
                        <div class="d-flex justify-content-between align-items-center mb-3">
                          <span class="task-budget-modern">₹${task.budget.toLocaleString()}</span>
                          <span class="countdown-timer">${this.getTimeUntilDeadline(task.deadline)}</span>
                        </div>
                        
                        ${pingsCount > 0 ? `
                          <div class="alert alert-success">
                            <i class="fas fa-bell me-2"></i>
                            <strong>${pingsCount}</strong> ping(s) received!
                            ${pingsCount > 0 ? '<br><small>Check your email for contact details</small>' : ''}
                          </div>
                        ` : `
                          <div class="text-muted text-center">
                            <i class="fas fa-clock me-1"></i>Waiting for pings...
                          </div>
                        `}
                        
                        <!-- Task Status Controls -->
                        <div class="task-actions mt-3">
                          ${this.renderStatusButtons(task)}
                        </div>
                      </div>
                    </div>
                  </div>
                `;
                }).join('')}
              </div>
            ` : (this.state.user ? `
              <div class="text-center text-white mt-5">
                <div class="glass-card p-4">
                  <i class="fas fa-clipboard-list fa-3x mb-3 opacity-50"></i>
                  <h4>No Tasks Posted Yet</h4>
                  <p>Create your first task to get started!</p>
                </div>
              </div>
            ` : '')}
          </div>
        </div>
      </div>
    `;
  }

  // Render browse tasks page
  renderBrowsePage() {
    const filteredTasks = this.getFilteredTasks();
    
    return `
      <div style="margin-top: 100px;" class="container">
        <div class="row">
          <div class="col-lg-3 mb-4">
            <div class="glass-card p-4">
              <h5 class="text-white mb-3">
                <i class="fas fa-filter me-2"></i>Filters
              </h5>
              
              <div class="mb-3">
                <label class="form-label text-white">Category</label>
                <select class="form-control" onchange="app.handleFilterChange('category', this.value)">
                  <option value="all" ${this.state.filters.category === 'all' ? 'selected' : ''}>All Categories</option>
                  ${this.categories.map(cat => `
                    <option value="${cat.name}" ${this.state.filters.category === cat.name ? 'selected' : ''}>
                      ${cat.icon} ${cat.name}
                    </option>
                  `).join('')}
                </select>
              </div>
              
              <div class="mb-3">
                <label class="form-label text-white">Sort By</label>
                <select class="form-control" onchange="app.handleFilterChange('sortBy', this.value)">
                  <option value="latest" ${this.state.filters.sortBy === 'latest' ? 'selected' : ''}>Latest First</option>
                  <option value="budget-high" ${this.state.filters.sortBy === 'budget-high' ? 'selected' : ''}>Budget: High to Low</option>
                  <option value="budget-low" ${this.state.filters.sortBy === 'budget-low' ? 'selected' : ''}>Budget: Low to High</option>
                  <option value="deadline" ${this.state.filters.sortBy === 'deadline' ? 'selected' : ''}>Deadline: Urgent First</option>
                </select>
              </div>
            </div>
          </div>
          
          <div class="col-lg-9">
            <div class="d-flex justify-content-between align-items-center mb-4">
              <h2 class="text-white">
                <i class="fas fa-tasks me-2"></i>Available Tasks
                <span class="badge bg-primary ms-2">${filteredTasks.length}</span>
              </h2>
            </div>
            
            ${filteredTasks.length > 0 ? `
              <div class="row">
                ${filteredTasks.map(task => `
                  <div class="col-lg-6 col-md-6 mb-4">
                    <div class="modern-task-card h-100 ${task.status === 'in-progress' ? 'task-in-progress' : ''}">
                      <div class="p-4 d-flex flex-column h-100">
                        <div class="d-flex justify-content-between align-items-start mb-3">
                          <div class="task-category-badge category-${task.category.toLowerCase()}">
                            ${this.categories.find(c => c.name === task.category)?.icon || '✨'} ${task.category}
                          </div>
                          ${task.status === 'in-progress' ? '<span class="badge bg-warning text-dark ms-2"><i class="fas fa-hourglass-half"></i> In Progress</span>' : ''}
                        </div>
                        
                        <h5 class="mb-3">${task.title}</h5>
                        <p class="text-muted mb-3 flex-grow-1">${task.description.length > 150 ? task.description.substring(0, 150) + '...' : task.description}</p>
                        
                        <div class="d-flex justify-content-between align-items-center mb-3">
                          <span class="task-budget-modern">₹${task.budget.toLocaleString()}</span>
                          <span class="countdown-timer">${this.getTimeUntilDeadline(task.deadline)}</span>
                        </div>
                        
                        <div class="d-flex justify-content-between align-items-center mb-3">
                          <small class="text-muted">
                            <i class="fas fa-user me-1"></i>by ${task.posterName}
                          </small>
                          <small class="text-muted">
                            <i class="fas fa-clock me-1"></i>${this.getRelativeTime(task.postedAt)}
                          </small>
                        </div>
                        
                        ${this.state.user ? `
                          <button class="btn btn-primary w-100" onclick='app.handlePingTask(${JSON.stringify(task).replace(/'/g, "&apos;")});'>
                            <i class="fas fa-paper-plane me-2"></i>
                            ${task.status === 'in-progress' ? 'Send Ping (In Progress)' : 'Send Ping'}
                          </button>
                        ` : `
                          <button class="btn btn-outline-primary w-100" onclick="app.signInWithGoogle()">
                            <i class="fab fa-google me-2"></i>Sign in to Send Ping
                          </button>
                        `}
                      </div>
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : `
              <div class="text-center text-white">
                <div class="glass-card p-5">
                  <i class="fas fa-search fa-3x mb-3 opacity-50"></i>
                  <h4>No tasks found</h4>
                  <p>Try adjusting your filters or check back later for new opportunities!</p>
                  <button class="btn btn-primary" onclick="app.handleViewChange('post')">
                    <i class="fas fa-plus me-2"></i>Post the First Task
                  </button>
                </div>
              </div>
            `}
          </div>
        </div>
      </div>
    `;
  }
  
  // Get relative time (e.g., "2 hours ago")
  getRelativeTime(timestamp) {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return 'Just now';
  }
  
  // Render My Tasks page
  renderMyTasksPage() {
    const { user, userTasks, loading } = this.state;
    
    if (!user) {
      return `
        <div style="margin-top: 100px;" class="container">
          <div class="row justify-content-center">
            <div class="col-lg-8">
              <div class="text-center text-white">
                <div class="glass-card p-5">
                  <i class="fas fa-sign-in-alt fa-4x mb-3 opacity-50"></i>
                  <h2>Sign In Required</h2>
                  <p class="lead mb-4">Please sign in to view your posted tasks and received pings</p>
                  <button class="btn btn-primary btn-lg" onclick="app.signInWithGoogle()">
                    <i class="fab fa-google me-2"></i>Sign in with Google
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    }
    
    return `
      <div style="margin-top: 100px;" class="container">
        <div class="row">
          <div class="col-12">
            <div class="d-flex justify-content-between align-items-center mb-4">
              <h2 class="text-white">
                <i class="fas fa-tasks me-2"></i>My Posted Tasks
                <span class="badge bg-primary ms-2">${userTasks.length}</span>
              </h2>
              <button class="btn btn-success" onclick="app.handleViewChange('post')">
                <i class="fas fa-plus me-2"></i>Post New Task
              </button>
            </div>
            
            ${userTasks.length > 0 ? `
              <div class="row">
                ${userTasks.map(task => {
                  const pingsCount = task.pings ? task.pings.length : 0;
                  return `
                    <div class="col-lg-6 mb-4">
                      <div class="modern-task-card">
                        <div class="p-4">
                          <div class="d-flex justify-content-between align-items-start mb-3">
                            <div class="flex-grow-1">
                              <div class="task-category-badge category-${task.category.toLowerCase()}">
                                ${this.categories.find(c => c.name === task.category)?.icon || '✨'} ${task.category}
                              </div>
                              <h4 class="mb-2">${task.title}</h4>
                              <p class="text-muted mb-3">${task.description}</p>
                              <div class="d-flex justify-content-between align-items-center mb-3">
                                <span class="task-budget-modern">₹${task.budget.toLocaleString()}</span>
                                <span class="countdown-timer">${this.getTimeUntilDeadline(task.deadline)}</span>
                              </div>
                              <div class="task-meta mb-3">
                                <small class="text-muted">
                                  <i class="fas fa-calendar me-1"></i>Deadline: ${this.formatDate(task.deadline)}
                                </small>
                                <small class="text-muted ms-3">
                                  <i class="fas fa-clock me-1"></i>Posted ${this.getRelativeTime(task.createdAt)}
                                </small>
                              </div>
                            </div>
                            ${this.getStatusBadge(task.status || 'open')}
                          </div>
                          
                          <!-- STATUS CONTROL BUTTONS -->
                          <div class="task-actions mt-3">
                            ${this.renderStatusButtons(task)}
                          </div>
                          
                          <hr class="my-3">
                          
                          <div class="pings-section">
                            <h5 class="mb-3">
                              <i class="fas fa-bell me-2"></i>Pings Received
                              <span class="badge bg-primary">${pingsCount}</span>
                            </h5>
                            
                            ${pingsCount > 0 ? `
                              <div class="pings-list">
                                ${task.pings.map(ping => `
                                  <div class="ping-card mb-3">
                                    <div class="d-flex align-items-start">
                                      ${ping.workerPhoto ? `
                                        <img src="${ping.workerPhoto}" class="ping-avatar me-3" alt="${ping.workerName}">
                                      ` : `
                                        <div class="ping-avatar me-3 bg-primary text-white d-flex align-items-center justify-content-center">
                                          <i class="fas fa-user"></i>
                                        </div>
                                      `}
                                      <div class="flex-grow-1">
                                        <h6 class="mb-1">${ping.workerName}</h6>
                                        <p class="mb-2 text-muted">${ping.message}</p>
                                        <div class="ping-info mb-2">
                                          <span><i class="fas fa-envelope me-1"></i>${ping.workerEmail}</span>
                                          <span class="ms-3"><i class="fas fa-phone me-1"></i>${ping.workerPhone}</span>
                                          <span class="ms-3 text-muted">${this.getRelativeTime(ping.timestamp)}</span>
                                        </div>
                                        <div class="ping-actions">
                                          <a href="mailto:${ping.workerEmail}" class="btn btn-sm btn-outline-primary me-2" target="_blank">
                                            <i class="fas fa-envelope me-1"></i>Email
                                          </a>
                                          <a href="tel:${ping.workerPhone}" class="btn btn-sm btn-outline-success">
                                            <i class="fas fa-phone me-1"></i>Call
                                          </a>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                `).join('')}
                              </div>
                            ` : `
                              <div class="empty-pings text-center py-4">
                                <i class="fas fa-bell-slash fa-2x mb-2 text-muted"></i>
                                <p class="text-muted mb-0">No pings received yet</p>
                                <small class="text-muted">Your task is visible to all students. Pings will appear here when received.</small>
                              </div>
                            `}
                          </div>
                        </div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : `
              <div class="text-center text-white">
                <div class="glass-card p-5">
                  <i class="fas fa-inbox fa-4x mb-3 opacity-50"></i>
                  <h3>No Tasks Posted Yet</h3>
                  <p class="lead mb-4">Create your first task to start receiving pings from fellow students!</p>
                  <button class="btn btn-primary btn-lg" onclick="app.handleViewChange('post')">
                    <i class="fas fa-plus me-2"></i>Post Your First Task
                  </button>
                </div>
              </div>
            `}
          </div>
        </div>
      </div>
    `;
  }

  // Render About page
  renderAboutPage() {
    return `
      <div style="margin-top: 100px;" class="container">
        <div class="row justify-content-center">
          <div class="col-lg-8">
            <div class="text-center text-white mb-5">
              <img src="https://user-gen-media-assets.s3.amazonaws.com/seedream_images/bb5a22d3-5745-4f59-ac2b-8301344d7d1c.png" alt="TaskLink Logo" style="width: 100px; height: 100px; border-radius: 20px; margin-bottom: 2rem;">
              <h1>About TaskLink</h1>
              <p class="lead">Connecting University of Mysore students through collaborative task-sharing</p>
            </div>
            
            <div class="glass-card p-5 mb-4">
              <h3 class="mb-4">
                <i class="fas fa-bullseye me-2"></i>Our Mission
              </h3>
              <p>TaskLink is designed to create a supportive ecosystem where University of Mysore students can help each other succeed. Whether you need assistance with academic work, creative projects, or everyday tasks, our platform connects you with fellow students who have the skills and time to help.</p>
            </div>
            
            <div class="glass-card p-5 mb-4">
              <h3 class="mb-4">
                <i class="fas fa-cogs me-2"></i>How It Works
              </h3>
              <div class="row">
                <div class="col-md-4 text-center mb-4">
                  <div class="feature-icon" style="font-size: 3rem; margin-bottom: 1rem;">📝</div>
                  <h5>Post Your Task</h5>
                  <p>Describe what you need help with, set a budget and deadline</p>
                </div>
                <div class="col-md-4 text-center mb-4">
                  <div class="feature-icon" style="font-size: 3rem; margin-bottom: 1rem;">📬</div>
                  <h5>Receive Pings</h5>
                  <p>Interested students will send you pings with their details</p>
                </div>
                <div class="col-md-4 text-center mb-4">
                  <div class="feature-icon" style="font-size: 3rem; margin-bottom: 1rem;">✅</div>
                  <h5>Get It Done</h5>
                  <p>Choose the best fit and connect to complete your task</p>
                </div>
              </div>
            </div>
            
            <div class="glass-card p-5 mb-4">
              <h3 class="mb-4">
                <i class="fas fa-shield-alt me-2"></i>Safety Tips
              </h3>
              <ul class="list-unstyled">
                <li class="mb-2"><i class="fas fa-check-circle text-success me-2"></i>Always meet in public places on campus</li>
                <li class="mb-2"><i class="fas fa-check-circle text-success me-2"></i>Verify student ID before payment</li>
                <li class="mb-2"><i class="fas fa-check-circle text-success me-2"></i>Use university email for verification</li>
                <li class="mb-2"><i class="fas fa-check-circle text-success me-2"></i>Don't share sensitive personal information</li>
                <li class="mb-2"><i class="fas fa-check-circle text-success me-2"></i>Report suspicious activity</li>
              </ul>
            </div>
            
            <div class="glass-card p-5">
              <h3 class="mb-4">
                <i class="fas fa-envelope me-2"></i>Contact Us
              </h3>
              <p>Have questions or suggestions? We'd love to hear from you!</p>
              <p>
                <i class="fas fa-envelope me-2"></i>Email: support@tasklink-mysore.edu<br>
                <i class="fas fa-university me-2"></i>University of Mysore<br>
                <i class="fas fa-map-marker-alt me-2"></i>Crawford Hall, Mysuru, Karnataka
              </p>
            </div>
          </div>
        </div>
      </div>
    `;
  }
  
  // Render How It Works page
  renderHowItWorksPage() {
    return `
      <div style="margin-top: 100px;" class="container">
        <div class="text-center text-white mb-5">
          <h1>How TaskLink Works</h1>
          <p class="lead">A step-by-step guide to using our platform effectively</p>
        </div>
        
        <div class="row">
          <div class="col-lg-6 mb-4">
            <div class="glass-card p-4 h-100">
              <h3 class="text-primary mb-3">
                <i class="fas fa-user-plus me-2"></i>For Task Posters
              </h3>
              <div class="mb-4">
                <h5><span class="badge bg-primary me-2">1</span>Create Your Task</h5>
                <p>Fill out the task form with clear details, fair budget, and realistic deadline.</p>
              </div>
              <div class="mb-4">
                <h5><span class="badge bg-primary me-2">2</span>Wait for Pings</h5>
                <p>Interested students will send pings explaining why they're suitable for your task.</p>
              </div>
              <div class="mb-4">
                <h5><span class="badge bg-primary me-2">3</span>Choose Your Helper</h5>
                <p>Review pings and contact the student who best fits your requirements.</p>
              </div>
              <div>
                <h5><span class="badge bg-primary me-2">4</span>Complete & Pay</h5>
                <p>Meet on campus, verify work quality, and complete payment as agreed.</p>
              </div>
            </div>
          </div>
          
          <div class="col-lg-6 mb-4">
            <div class="glass-card p-4 h-100">
              <h3 class="text-success mb-3">
                <i class="fas fa-search me-2"></i>For Task Workers
              </h3>
              <div class="mb-4">
                <h5><span class="badge bg-success me-2">1</span>Browse Available Tasks</h5>
                <p>Use filters to find tasks that match your skills and schedule.</p>
              </div>
              <div class="mb-4">
                <h5><span class="badge bg-success me-2">2</span>Send Strategic Pings</h5>
                <p>Craft compelling pings highlighting your relevant experience and availability.</p>
              </div>
              <div class="mb-4">
                <h5><span class="badge bg-success me-2">3</span>Get Selected</h5>
                <p>If chosen, the poster will contact you to discuss details and timeline.</p>
              </div>
              <div>
                <h5><span class="badge bg-success me-2">4</span>Deliver Quality Work</h5>
                <p>Complete the task professionally and build your reputation on campus.</p>
              </div>
            </div>
          </div>
        </div>
        
        <div class="row mt-5">
          <div class="col-lg-4 mb-4">
            <div class="glass-card p-4 text-center">
              <i class="fas fa-lightbulb fa-3x text-warning mb-3"></i>
              <h5>Tips for Success</h5>
              <ul class="list-unstyled text-left">
                <li>• Be specific in task descriptions</li>
                <li>• Set realistic budgets and deadlines</li>
                <li>• Communicate clearly and promptly</li>
                <li>• Meet in safe, public campus locations</li>
              </ul>
            </div>
          </div>
          
          <div class="col-lg-4 mb-4">
            <div class="glass-card p-4 text-center">
              <i class="fas fa-star fa-3x text-warning mb-3"></i>
              <h5>Quality Assurance</h5>
              <ul class="list-unstyled text-left">
                <li>• Review work before payment</li>
                <li>• Provide constructive feedback</li>
                <li>• Report any issues promptly</li>
                <li>• Build long-term partnerships</li>
              </ul>
            </div>
          </div>
          
          <div class="col-lg-4 mb-4">
            <div class="glass-card p-4 text-center">
              <i class="fas fa-handshake fa-3x text-success mb-3"></i>
              <h5>Community Guidelines</h5>
              <ul class="list-unstyled text-left">
                <li>• Respect fellow students</li>
                <li>• Honor commitments</li>
                <li>• Maintain academic integrity</li>
                <li>• Support the community</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  renderContent() {
    const { currentView } = this.state;
    
    switch (currentView) {
      case 'post':
        return this.renderPostPage();
      case 'browse':
        return this.renderBrowsePage();
      case 'my-tasks':
        return this.renderMyTasksPage();
      case 'about':
        return this.renderAboutPage();
      default:
        return this.renderHomePage();
    }
  }

  // Main render method with performance tracking
  render() {
    // Prevent excessive rendering
    const now = Date.now();
    if (now - (window.performanceMetrics?.lastRender || 0) < 16) { // ~60fps limit
      return;
    }
    
    window.performanceMetrics = {
      renderCount: (window.performanceMetrics?.renderCount || 0) + 1,
      lastRender: now
    };
    
    const app = document.getElementById('app');
    if (app) {
      app.innerHTML = `
        ${this.renderNavbar()}
        ${this.renderContent()}
      `;
      
      // Add form event listener if on post screen
      if (this.state.currentView === 'post' && this.state.user) {
        // Use setTimeout to ensure DOM is ready
        setTimeout(() => this.attachFormListeners(), 10);
      }
    }
  }

  // Attach form event listeners with proper cleanup
  attachFormListeners() {
    const form = document.getElementById('task-form');
    if (form && !form.hasTaskLinkListeners) {
      // Mark form to prevent duplicate listeners
      form.hasTaskLinkListeners = true;
      
      // Form submission
      form.addEventListener('submit', this.handleSubmitTask);
      
      // Input change listeners with immediate UI updates
      const inputs = ['title', 'category', 'description', 'budget', 'deadline'];
      inputs.forEach(field => {
        const input = document.getElementById(field);
        if (input && !input.hasTaskLinkListener) {
          input.hasTaskLinkListener = true;
          
          // Set initial value from state (skip name/contact for authenticated users)
          input.value = this.state.formData[field] || '';
          
          input.addEventListener('input', (e) => {
            // Immediate state update for form fields (no debouncing needed)
            this.state.formData[field] = e.target.value;
          });
        }
      });
    }
  }
}

// Initialize the application with error handling
let app;

// Performance monitoring
function logPerformanceMetrics() {
  if (window.performanceMetrics) {
    console.log(`TaskLink Performance: ${window.performanceMetrics.renderCount} renders`);
  }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  try {
    app = new TaskLinkApp();
    
    // Log performance metrics periodically (development only)
    setInterval(logPerformanceMetrics, 30000);
    
    // Show initial loading state
    const appElement = document.getElementById('app');
    if (appElement && !appElement.innerHTML.trim()) {
      appElement.innerHTML = `
        <div class="d-flex justify-content-center align-items-center" style="min-height: 100vh; background: #0f0f0f;">
          <div class="text-center text-white">
            <div class="loading-spinner mb-3" style="width: 3rem; height: 3rem;"></div>
            <h4>Loading TaskLink...</h4>
            <p class="text-muted">Initializing Firebase connection</p>
          </div>
        </div>
      `;
    }
  } catch (error) {
    console.error('Failed to initialize TaskLink:', error);
    document.getElementById('app').innerHTML = `
      <div class="container mt-5 text-center">
        <div class="alert alert-danger">
          <h4>Error Loading TaskLink</h4>
          <p>Please refresh the page to try again.</p>
          <pre class="mt-3 text-left">${error.message}</pre>
        </div>
      </div>
    `;
  }
});

// Global error handler
window.addEventListener('error', (e) => {
  console.error('TaskLink Error:', e.error);
});

// Unhandled promise rejection handler
window.addEventListener('unhandledrejection', (e) => {
  console.error('TaskLink Promise Rejection:', e.reason);
  e.preventDefault();
});

// Enhanced keyboard support and accessibility
document.addEventListener('keydown', (e) => {
  // Enter key support for interactive elements
  if (e.key === 'Enter' && (e.target.classList.contains('choice-button') || e.target.classList.contains('btn'))) {
    e.preventDefault();
    e.target.click();
  }
  
  // Escape key to close modals
  if (e.key === 'Escape') {
    const openModals = document.querySelectorAll('.modal.show');
    openModals.forEach(modal => {
      const bsModal = bootstrap.Modal.getInstance(modal);
      if (bsModal) bsModal.hide();
    });
  }
});

// Intersection Observer for animations
const observerOptions = {
  threshold: 0.1,
  rootMargin: '0px 0px -50px 0px'
};

const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.style.animation = 'fadeInUp 0.6s ease-out forwards';
    }
  });
}, observerOptions);

// Observe elements when they're added to DOM
const observeElements = () => {
  document.querySelectorAll('.modern-task-card, .glass-card, .feature-card').forEach(el => {
    observer.observe(el);
  });
};

// Optimized element observation
let observeTimeout;
function scheduleObserve() {
  if (observeTimeout) clearTimeout(observeTimeout);
  observeTimeout = setTimeout(observeElements, 500);
}

// Observe when content changes
setInterval(scheduleObserve, 2000);

// Clean up on page unload
window.addEventListener('beforeunload', () => {
  if (observeTimeout) clearTimeout(observeTimeout);
  if (observer) observer.disconnect();
});