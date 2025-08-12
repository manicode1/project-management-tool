import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { getFirestore, collection, doc, addDoc, onSnapshot, query, where, updateDoc, deleteDoc, getDocs } from 'firebase/firestore';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';
import { Plus, Trash2, UserPlus, ArrowLeft, Loader2, Users, X, Check, AlertTriangle, Info } from 'lucide-react';

// --- Firebase Configuration ---
const firebaseConfig = {
  apiKey: "AIzaSyDMlZ090_5WMXjsX6msXeDoTeZKoGAdWb0",
  authDomain: "project-management-tool-494c9.firebaseapp.com",
  projectId: "project-management-tool-494c9",
  storageBucket: "project-management-tool-494c9.appspot.com",
  messagingSenderId: "575790456663",
  appId: "1:575790456663:web:75f6c4d105fdca6a0f6812"
};

// --- Initialize Firebase ---
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// --- Helper Functions ---
const reorder = (list, startIndex, endIndex) => {
    const result = Array.from(list);
    const [removed] = result.splice(startIndex, 1);
    result.splice(endIndex, 0, removed);
    return result;
};

const move = (source, destination, droppableSource, droppableDestination) => {
    const sourceClone = Array.from(source);
    const destClone = Array.from(destination);
    const [removed] = sourceClone.splice(droppableSource.index, 1);
    destClone.splice(droppableDestination.index, 0, removed);
    return { [droppableSource.droppableId]: sourceClone, [droppableDestination.droppableId]: destClone };
};

// --- Main App Component ---
export default function App() {
    const [user, setUser] = useState(null);
    const [loadingAuth, setLoadingAuth] = useState(true);
    const [selectedProject, setSelectedProject] = useState(null);

    useEffect(() => {
        const authUnsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            if (currentUser) {
                setUser(currentUser);
            } else {
                try {
                    await signInAnonymously(auth);
                } catch (error) {
                    console.error("Anonymous Sign-In Error:", error);
                }
            }
            setLoadingAuth(false);
        });
        return () => authUnsubscribe();
    }, []);

    const handleProjectSelect = (projectId) => {
        setSelectedProject(projectId);
    };

    const handleBackToDashboard = () => {
        setSelectedProject(null);
    };

    if (loadingAuth) {
        return <LoadingScreen message="Authenticating..." />;
    }

    if (!user) {
        return <LoadingScreen message="Waiting for user session..." />;
    }

    return (
        <div className="bg-gray-100 dark:bg-gray-900 text-gray-900 dark:text-gray-100 min-h-screen font-sans">
            <Header user={user} />
            <main className="p-4 sm:p-6 lg:p-8">
                {selectedProject ? (
                    <ProjectView projectId={selectedProject} onBack={handleBackToDashboard} currentUser={user} />
                ) : (
                    <Dashboard onProjectSelect={handleProjectSelect} currentUser={user} />
                )}
            </main>
        </div>
    );
}

// --- UI Components ---

function Header({ user }) {
    return (
        <header className="bg-white dark:bg-gray-800 shadow-md p-4 flex justify-between items-center">
            <div className="flex items-center space-x-3">
                <svg className="w-8 h-8 text-blue-500" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M9 20L3 17V4L9 7V20Z" fill="currentColor"></path><path d="M15 20L9 17V7L15 4V20Z" fill="currentColor"></path><path d="M21 17L15 20V4L21 7V17Z" fill="currentColor"></path></svg>
                <h1 className="text-xl md:text-2xl font-bold text-gray-800 dark:text-white">ProjectFlow</h1>
            </div>
            <div className="text-sm text-gray-600 dark:text-gray-300">
                <span className="hidden sm:inline">Signed in as: </span>{user.isAnonymous ? "Anonymous" : user.email || user.uid}
            </div>
        </header>
    );
}

function LoadingScreen({ message }) {
    return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100 dark:bg-gray-900">
            <Loader2 className="w-12 h-12 animate-spin text-blue-500" />
            <p className="mt-4 text-lg text-gray-700 dark:text-gray-300">{message}</p>
        </div>
    );
}

function Dashboard({ onProjectSelect, currentUser }) {
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);

    useEffect(() => {
        if (!currentUser) return;
        setLoading(true);
        // CORRECTED PATH: Simplified to a top-level collection 'projects'
        const projectsRef = collection(db, 'projects');
        const q = query(projectsRef, where('members', 'array-contains', currentUser.uid));

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const userProjects = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setProjects(userProjects);
            setLoading(false);
        }, (error) => {
            console.error("Error fetching projects:", error);
            setLoading(false);
        });

        return () => unsubscribe();
    }, [currentUser]);

    const handleCreateProject = async (projectName, projectDescription) => {
        if (!projectName.trim()) return;
        const newProject = {
            name: projectName,
            description: projectDescription,
            ownerId: currentUser.uid,
            members: [currentUser.uid],
            createdAt: new Date(),
        };
        try {
            // CORRECTED PATH
            const projectsRef = collection(db, 'projects');
            await addDoc(projectsRef, newProject);
            setIsModalOpen(false);
        } catch (error) {
            console.error("Error creating project:", error);
        }
    };

    return (
        <div className="max-w-7xl mx-auto">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl sm:text-3xl font-bold">Your Projects</h2>
                <button
                    onClick={() => setIsModalOpen(true)}
                    className="flex items-center bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded-lg shadow-md transition-transform transform hover:scale-105"
                >
                    <Plus className="w-5 h-5 mr-2" />
                    New Project
                </button>
            </div>

            {loading ? (
                <div className="flex justify-center items-center p-10">
                    <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                </div>
            ) : projects.length === 0 ? (
                <div className="text-center bg-white dark:bg-gray-800 p-10 rounded-lg shadow-sm">
                    <p className="text-lg text-gray-600 dark:text-gray-400">You don't have any projects yet.</p>
                    <p className="mt-2 text-sm text-gray-500">Click "New Project" to get started!</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {projects.map(project => (
                        <div
                            key={project.id}
                            onClick={() => onProjectSelect(project.id)}
                            className="bg-white dark:bg-gray-800 rounded-lg shadow-lg overflow-hidden cursor-pointer transition-all duration-300 hover:shadow-xl hover:-translate-y-1"
                        >
                            <div className="p-6">
                                <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-2 truncate">{project.name}</h3>
                                <p className="text-gray-600 dark:text-gray-400 text-sm h-10 overflow-hidden">{project.description || 'No description.'}</p>
                                <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700 flex justify-between items-center">
                                    <div className="flex items-center">
                                        <Users className="w-4 h-4 mr-2 text-gray-500" />
                                        <span className="text-sm text-gray-500">{project.members.length} member(s)</span>
                                    </div>
                                    <span className="text-xs text-gray-400">
                                        {project.createdAt?.toDate().toLocaleDateString()}
                                    </span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
            
            <ProjectModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSubmit={handleCreateProject}
            />
        </div>
    );
}

function ProjectView({ projectId, onBack, currentUser }) {
    const [project, setProject] = useState(null);
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isTaskModalOpen, setTaskModalOpen] = useState(false);
    const [isInviteModalOpen, setInviteModalOpen] = useState(false);
    const [isDeleteModalOpen, setDeleteModalOpen] = useState(false);

    const columns = useMemo(() => ({
        todo: { name: 'To Do', items: tasks.filter(t => t.status === 'todo') },
        inprogress: { name: 'In Progress', items: tasks.filter(t => t.status === 'inprogress') },
        done: { name: 'Done', items: tasks.filter(t => t.status === 'done') },
    }), [tasks]);

    useEffect(() => {
        setLoading(true);
        // CORRECTED PATH
        const projectRef = doc(db, 'projects', projectId);
        const projectUnsubscribe = onSnapshot(projectRef, (doc) => {
            if (doc.exists()) {
                setProject({ id: doc.id, ...doc.data() });
            } else {
                console.error("Project not found!");
                onBack();
            }
        });

        // CORRECTED PATH
        const tasksRef = collection(db, 'tasks');
        const q = query(tasksRef, where('projectId', '==', projectId));
        const tasksUnsubscribe = onSnapshot(q, (snapshot) => {
            const fetchedTasks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setTasks(fetchedTasks);
            setLoading(false);
        });

        return () => {
            projectUnsubscribe();
            tasksUnsubscribe();
        };
    }, [projectId, onBack]);

    const handleDragEnd = async (result) => {
        const { source, destination } = result;
        if (!destination) return;

        const sourceColId = source.droppableId;
        const destColId = destination.droppableId;
        
        if (sourceColId !== destColId) {
            const movedTask = tasks.find(t => t.id === result.draggableId);
            if (movedTask) {
                // CORRECTED PATH
                const taskRef = doc(db, 'tasks', movedTask.id);
                try {
                    await updateDoc(taskRef, { status: destColId });
                } catch (error) {
                    console.error("Error updating task status: ", error);
                }
            }
        }
    };

    const handleCreateTask = async (title, description) => {
        if (!title.trim()) return;
        const newTask = {
            title,
            description,
            projectId,
            status: 'todo',
            createdAt: new Date(),
            createdBy: currentUser.uid,
        };
        try {
            // CORRECTED PATH
            await addDoc(collection(db, 'tasks'), newTask);
            setTaskModalOpen(false);
        } catch (error) {
            console.error("Error creating task:", error);
        }
    };
    
    const handleDeleteTask = async (taskId) => {
        try {
            // CORRECTED PATH
            await deleteDoc(doc(db, 'tasks', taskId));
        } catch (error) {
            console.error("Error deleting task:", error);
        }
    };

    const handleDeleteProject = async () => {
        try {
            // CORRECTED PATH
            const tasksQuery = query(collection(db, 'tasks'), where('projectId', '==', projectId));
            const taskSnapshot = await getDocs(tasksQuery);
            const deletePromises = taskSnapshot.docs.map(d => deleteDoc(d.ref));
            await Promise.all(deletePromises);

            // CORRECTED PATH
            await deleteDoc(doc(db, 'projects', projectId));
            onBack();
        } catch (error) {
            console.error("Error deleting project:", error);
        }
    };
    
    const isOwner = project?.ownerId === currentUser.uid;

    if (loading || !project) {
        return <LoadingScreen message="Loading project..." />;
    }

    return (
        <div>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                <div>
                    <button onClick={onBack} className="flex items-center text-sm text-blue-500 hover:underline mb-2">
                        <ArrowLeft className="w-4 h-4 mr-1" />
                        Back to Projects
                    </button>
                    <h2 className="text-3xl font-bold">{project.name}</h2>
                    <p className="text-gray-500 dark:text-gray-400 mt-1">{project.description}</p>
                </div>
                <div className="flex items-center space-x-2">
                    <button
                        onClick={() => setTaskModalOpen(true)}
                        className="flex items-center bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded-lg shadow-md transition-transform transform hover:scale-105"
                    >
                        <Plus className="w-5 h-5 mr-2" />
                        Add Task
                    </button>
                    {isOwner && (
                        <>
                            <button
                                onClick={() => setInviteModalOpen(true)}
                                className="flex items-center bg-green-500 hover:bg-green-600 text-white font-bold py-2 px-4 rounded-lg shadow-md transition-transform transform hover:scale-105"
                            >
                                <UserPlus className="w-5 h-5 mr-2" />
                                Invite
                            </button>
                            <button
                                onClick={() => setDeleteModalOpen(true)}
                                className="flex items-center bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-2 rounded-lg shadow-md transition-transform transform hover:scale-105"
                                title="Delete Project"
                            >
                                <Trash2 className="w-5 h-5" />
                            </button>
                        </>
                    )}
                </div>
            </div>

            <DragDropContext onDragEnd={handleDragEnd}>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {Object.entries(columns).map(([id, column]) => (
                        <KanbanColumn key={id} id={id} column={column} onDeleteTask={handleDeleteTask} currentUser={currentUser} project={project} />
                    ))}
                </div>
            </DragDropContext>

            <TaskModal
                isOpen={isTaskModalOpen}
                onClose={() => setTaskModalOpen(false)}
                onSubmit={handleCreateTask}
            />
            {isOwner && (
                <InviteModal
                    isOpen={isInviteModalOpen}
                    onClose={() => setInviteModalOpen(false)}
                    project={project}
                />
            )}
            {isOwner && (
                 <ConfirmModal
                    isOpen={isDeleteModalOpen}
                    onClose={() => setDeleteModalOpen(false)}
                    onConfirm={handleDeleteProject}
                    title="Delete Project"
                    message={`Are you sure you want to delete the project "${project.name}"? This will also delete all associated tasks. This action cannot be undone.`}
                />
            )}
        </div>
    );
}

function KanbanColumn({ id, column, onDeleteTask, currentUser, project }) {
    return (
        <div className="bg-gray-200 dark:bg-gray-800 rounded-lg p-4 flex flex-col">
            <h3 className="text-lg font-bold mb-4 px-2">{column.name} <span className="text-sm font-normal text-gray-500">{column.items.length}</span></h3>
            <Droppable droppableId={id}>
                {(provided, snapshot) => (
                    <div
                        {...provided.droppableProps}
                        ref={provided.innerRef}
                        className={`min-h-[200px] flex-grow transition-colors duration-200 rounded-lg ${snapshot.isDraggingOver ? 'bg-blue-100 dark:bg-blue-900/50' : ''}`}
                    >
                        {column.items.map((item, index) => (
                            <TaskCard key={item.id} item={item} index={index} onDeleteTask={onDeleteTask} currentUser={currentUser} project={project} />
                        ))}
                        {provided.placeholder}
                    </div>
                )}
            </Droppable>
        </div>
    );
}

function TaskCard({ item, index, onDeleteTask, currentUser, project }) {
    const [confirmDelete, setConfirmDelete] = useState(false);
    
    const isOwnerOrCreator = project.ownerId === currentUser.uid || item.createdBy === currentUser.uid;

    const handleDeleteClick = () => {
        if (confirmDelete) {
            onDeleteTask(item.id);
        } else {
            setConfirmDelete(true);
            setTimeout(() => setConfirmDelete(false), 3000); // Reset after 3 seconds
        }
    };
    
    return (
        <Draggable draggableId={item.id} index={index}>
            {(provided, snapshot) => (
                <div
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                    {...provided.dragHandleProps}
                    className={`bg-white dark:bg-gray-700 rounded-lg p-4 mb-4 shadow-md border-l-4 ${
                        item.status === 'done' ? 'border-green-500' :
                        item.status === 'inprogress' ? 'border-yellow-500' :
                        'border-red-500'
                    } ${snapshot.isDragging ? 'shadow-2xl scale-105' : ''}`}
                    style={{ ...provided.draggableProps.style }}
                >
                    <div className="flex justify-between items-start">
                        <h4 className="font-semibold text-gray-800 dark:text-gray-100 break-words w-11/12">{item.title}</h4>
                        {isOwnerOrCreator && (
                            <button
                                onClick={handleDeleteClick}
                                className={`p-1 rounded-full transition-colors ${confirmDelete ? 'bg-red-500 text-white' : 'text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600'}`}
                                title={confirmDelete ? "Confirm delete" : "Delete task"}
                            >
                                {confirmDelete ? <Check className="w-4 h-4" /> : <Trash2 className="w-4 h-4" />}
                            </button>
                        )}
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-2 break-words">{item.description}</p>
                </div>
            )}
        </Draggable>
    );
}

// --- Modal Components ---

function Modal({ isOpen, onClose, children, title }) {
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex justify-center items-center p-4">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-2xl w-full max-w-md transform transition-all" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center p-4 border-b dark:border-gray-700">
                    <h3 className="text-xl font-bold">{title}</h3>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-200 dark:hover:bg-gray-600">
                        <X className="w-6 h-6" />
                    </button>
                </div>
                <div className="p-6">
                    {children}
                </div>
            </div>
        </div>
    );
}

function ProjectModal({ isOpen, onClose, onSubmit }) {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');

    const handleSubmit = (e) => {
        e.preventDefault();
        onSubmit(name, description);
        setName('');
        setDescription('');
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Create New Project">
            <form onSubmit={handleSubmit}>
                <div className="mb-4">
                    <label htmlFor="projectName" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Project Name</label>
                    <input
                        type="text"
                        id="projectName"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:border-gray-600"
                        required
                    />
                </div>
                <div className="mb-6">
                    <label htmlFor="projectDesc" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description (Optional)</label>
                    <textarea
                        id="projectDesc"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        rows="3"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:border-gray-600"
                    />
                </div>
                <div className="flex justify-end space-x-3">
                    <button type="button" onClick={onClose} className="py-2 px-4 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 dark:bg-gray-600 dark:text-gray-100 dark:hover:bg-gray-500">Cancel</button>
                    <button type="submit" className="py-2 px-4 bg-blue-500 text-white rounded-md hover:bg-blue-600">Create Project</button>
                </div>
            </form>
        </Modal>
    );
}

function TaskModal({ isOpen, onClose, onSubmit }) {
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');

    const handleSubmit = (e) => {
        e.preventDefault();
        onSubmit(title, description);
        setTitle('');
        setDescription('');
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Create New Task">
            <form onSubmit={handleSubmit}>
                <div className="mb-4">
                    <label htmlFor="taskTitle" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Task Title</label>
                    <input type="text" id="taskTitle" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:border-gray-600" required />
                </div>
                <div className="mb-6">
                    <label htmlFor="taskDesc" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description (Optional)</label>
                    <textarea id="taskDesc" value={description} onChange={(e) => setDescription(e.target.value)} rows="3" className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:border-gray-600" />
                </div>
                <div className="flex justify-end space-x-3">
                    <button type="button" onClick={onClose} className="py-2 px-4 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 dark:bg-gray-600 dark:text-gray-100 dark:hover:bg-gray-500">Cancel</button>
                    <button type="submit" className="py-2 px-4 bg-blue-500 text-white rounded-md hover:bg-blue-600">Create Task</button>
                </div>
            </form>
        </Modal>
    );
}

function InviteModal({ isOpen, onClose, project }) {
    const [email, setEmail] = useState('');
    const [message, setMessage] = useState({ type: '', text: '' });

    const handleInvite = async (e) => {
        e.preventDefault();
        setMessage({ type: 'info', text: 'In a real application, an invitation would be sent to this email address.' });
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Invite to Project">
            <form onSubmit={handleInvite}>
                <div className="mb-4">
                    <label htmlFor="inviteEmail" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">User's Email</label>
                    <input type="email" id="inviteEmail" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:border-gray-600" required />
                </div>
                {message.text && (
                    <div className={`p-3 rounded-md mb-4 text-sm bg-blue-100 text-blue-800`}>
                        {message.text}
                    </div>
                )}
                <div className="flex justify-end space-x-3">
                    <button type="button" onClick={onClose} className="py-2 px-4 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 dark:bg-gray-600 dark:text-gray-100 dark:hover:bg-gray-500">Cancel</button>
                    <button type="submit" className="py-2 px-4 bg-green-500 text-white rounded-md hover:bg-green-600">Send Invite</button>
                </div>
            </form>
        </Modal>
    );
}

function ConfirmModal({ isOpen, onClose, onConfirm, title, message }) {
    return (
        <Modal isOpen={isOpen} onClose={onClose} title={title}>
            <div className="text-center">
                <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100">
                    <AlertTriangle className="h-6 w-6 text-red-600" />
                </div>
                <p className="text-gray-600 dark:text-gray-300 mt-4">{message}</p>
            </div>
            <div className="mt-6 flex justify-center space-x-4">
                <button type="button" onClick={onClose} className="py-2 px-6 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 dark:bg-gray-600 dark:text-gray-100 dark:hover:bg-gray-500">Cancel</button>
                <button type="button" onClick={onConfirm} className="py-2 px-6 bg-red-600 text-white rounded-md hover:bg-red-700">Delete</button>
            </div>
        </Modal>
    );
}
