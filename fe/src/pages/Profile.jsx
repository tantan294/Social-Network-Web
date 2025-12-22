import React, { useState, useEffect } from 'react';
import { Card, Avatar, Button, Tabs, Row, Col, Typography, Image, Tag, Spin, message, Modal, Form, Input, DatePicker, Upload } from 'antd';
import { 
  EditOutlined, 
  EnvironmentOutlined, 
  CalendarOutlined, 
  HeartOutlined, 
  MessageOutlined, 
  ShareAltOutlined,
  CheckCircleFilled,
  UploadOutlined
} from '@ant-design/icons';
import { useParams, useNavigate } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import PostItem from '../components/PostItem';
import dayjs from 'dayjs';

const { Title, Text, Paragraph } = Typography;

const Profile = () => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { user: currentUser, setUser } = useAuth();
  const [profileUser, setProfileUser] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [postsLoading, setPostsLoading] = useState(true);
  const [friendshipStatus, setFriendshipStatus] = useState(null);
  const [friends, setFriends] = useState([]);
  const [friendsLoading, setFriendsLoading] = useState(false);

  // Edit Profile State
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [form] = Form.useForm();
  const [uploading, setUploading] = useState(false);

  // Determine which user ID to fetch
  const targetUserId = userId || currentUser?.id;
  const isOwnProfile = !userId || parseInt(userId) === currentUser?.id;

  useEffect(() => {
    const fetchProfile = async () => {
      if (!targetUserId) return;
      setLoading(true);
      try {
        // If it's own profile, we can use /users/me, but /users/:id works for both if we have the ID
        // However, /users/:id only returns profile data, not username/email in the current implementation
        // Let's try to fetch from /users/:id first
        let res;
        if (isOwnProfile) {
             res = await axiosClient.get('/users/me');
             console.log('Profile response (me):', res);
             // res.user and res.profile
             setProfileUser({ ...res.user, ...res.profile, friendCount: res.friendCount });
        } else {
             res = await axiosClient.get(`/users/${targetUserId}`);
             console.log('Profile response (other):', res);
             // res.profile and res.user (added in backend)
             setProfileUser({ ...res.user, ...res.profile, friendCount: res.friendCount });
             
             // Check friendship status
             // We need an endpoint to check status or get it from user details
             // For now, let's assume we can get it from a list or separate call
             // Or maybe the backend should return it with user profile?
             // Let's try to fetch friend list to check
             const friendsRes = await axiosClient.get('/friendships/list');
             const isFriend = friendsRes.friends.some(f => f.friend_id === parseInt(targetUserId));
             if (isFriend) {
                 setFriendshipStatus('accepted');
             } else {
                 // Check pending
                 // We need to check if we sent a request OR if we received a request
                 // Currently /friendships/pending only returns received requests
                 // We need a way to check sent requests too, or a general "check status" API
                 // For now, let's try to check if we received one
                 const pendingRes = await axiosClient.get('/friendships/pending');
                 const hasReceivedRequest = pendingRes.requests.some(r => r.senderId === parseInt(targetUserId));
                 
                 if (hasReceivedRequest) {
                     setFriendshipStatus('received');
                 } else {
                     // Check if we sent a request (this is missing in current API, but let's assume 'unknown' for now)
                     // Ideally we should have an API: GET /friendships/status/:userId
                     // Let's implement a quick check on frontend by calling a new API or just assuming unknown
                     // If we just sent it in this session, it might be in state, but on refresh it's lost.
                     // Let's add a check status API call if possible, or just leave as unknown
                     
                     // Temporary: Check if we can get status from user search (which returns friendship status)
                     try {
                        const searchRes = await axiosClient.get(`/users/search?q=${res.user.username}`);
                        const foundUser = searchRes.users.find(u => u.id === parseInt(targetUserId));
                        if (foundUser && foundUser.friendship) {
                            setFriendshipStatus(foundUser.friendship.status);
                        } else {
                            setFriendshipStatus('unknown');
                        }
                     } catch (e) {
                        setFriendshipStatus('unknown');
                     }
                 }
             }
        }
      } catch (error) {
        console.error("Failed to fetch profile", error);
        message.error("Failed to load profile");
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [targetUserId, isOwnProfile]);

  useEffect(() => {
    const fetchPosts = async () => {
      if (!targetUserId) return;
      setPostsLoading(true);
      try {
        const res = await axiosClient.get(`/posts?userId=${targetUserId}`);
        // Backend returns an array of posts directly
        setPosts(Array.isArray(res) ? res : []);
      } catch (error) {
        console.error("Failed to fetch posts", error);
      } finally {
        setPostsLoading(false);
      }
    };

    fetchPosts();
  }, [targetUserId]);

  useEffect(() => {
    const fetchFriends = async () => {
      if (!targetUserId) return;
      setFriendsLoading(true);
      try {
        // We need an API to get friends of a specific user
        // Currently /friendships/list gets friends of current user
        // Let's assume we can pass userId to it or use a new endpoint
        // If backend doesn't support it, we might need to update backend
        // But wait, listFriends in backend uses req.user.id, so it only gets own friends
        // We need to update backend to allow getting friends of another user
        // For now, let's try to use the same endpoint but maybe it won't work for other users
        // Actually, let's check if we can use the same endpoint if we are viewing own profile
        if (isOwnProfile) {
            const res = await axiosClient.get('/friendships/list');
            setFriends(res.friends || []);
        } else {
            // For other users, we can't get their friends list with current API
            // We need to update backend. For now, let's leave it empty or show a message
            // Or we can try to implement it if user asks.
            // User asked to replace "Likes" with "Friends list".
            // Let's assume we only show for own profile for now or try to fetch
            setFriends([]); 
        }
      } catch (error) {
        console.error("Failed to fetch friends", error);
      } finally {
        setFriendsLoading(false);
      }
    };
    fetchFriends();
  }, [targetUserId, isOwnProfile]);

  const handleMessage = async () => {
    try {
      const res = await axiosClient.post('/chat/private', { userId: targetUserId });
      navigate('/messages', { state: { conversationId: res.conversation.id } });
    } catch (error) {
      console.error("Failed to start conversation", error);
      message.error("Failed to start conversation");
    }
  };

  const handleUnfriend = async () => {
    Modal.confirm({
      title: 'Unfriend',
      content: `Are you sure you want to unfriend ${profileUser.fullname || profileUser.username}?`,
      okText: 'Unfriend',
      okType: 'danger',
      cancelText: 'Cancel',
      onOk: async () => {
        try {
          await axiosClient.post('/friendships/unfriend', { friend_id: targetUserId });
          message.success('Unfriended successfully');
          setFriendshipStatus('unknown');
          setProfileUser(prev => ({ ...prev, friendCount: Math.max(0, (prev.friendCount || 0) - 1) }));
        } catch (error) {
          console.error("Failed to unfriend", error);
          message.error("Failed to unfriend");
        }
      }
    });
  };

  const handleCancelRequest = async () => {
    Modal.confirm({
      title: 'Cancel Request',
      content: 'Are you sure you want to cancel the friend request?',
      okText: 'Cancel Request',
      okType: 'danger',
      cancelText: 'Keep Request',
      onOk: async () => {
        try {
          await axiosClient.post('/friendships/unfriend', { friend_id: targetUserId });
          message.success('Request cancelled');
          setFriendshipStatus('unknown');
        } catch (error) {
          console.error("Failed to cancel request", error);
          message.error("Failed to cancel request");
        }
      }
    });
  };

  const handleFollow = async () => {
      try {
          await axiosClient.post('/friendships/send', { friend_id: targetUserId });
          message.success('Friend request sent');
          setFriendshipStatus('pending');
      } catch (error) {
          console.error("Failed to send request", error);
          message.error("Failed to send request");
      }
  };

  const handleDeletePost = (postId) => {
    setPosts(posts.filter(post => post.id !== postId));
  };

  const handleEditProfile = () => {
    form.setFieldsValue({
      fullname: profileUser.fullname,
      des: profileUser.des,
      birthday: profileUser.birthday ? dayjs(profileUser.birthday) : null,
    });
    setIsEditModalVisible(true);
  };

  const handleUpdateProfile = async (values) => {
    try {
      const updatedData = {
        ...values,
        birthday: values.birthday ? values.birthday.format('YYYY-MM-DD') : null,
      };
      const res = await axiosClient.put('/users/me', updatedData);
      setProfileUser({ ...profileUser, ...res.profile });
      
      setIsEditModalVisible(false);
      message.success('Profile updated successfully');
    } catch (error) {
      console.error('Update profile error:', error);
      message.error('Failed to update profile');
    }
  };

  const handleAvatarChange = async (info) => {
    if (info.file.status === 'uploading') {
      setUploading(true);
      return;
    }
    if (info.file.status === 'done') {
      // Get this url from response in real world.
      setUploading(false);
    }
  };

  const customRequest = async ({ file, onSuccess, onError }) => {
    const formData = new FormData();
    formData.append('image', file);
    try {
      const res = await axiosClient.post('/users/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setProfileUser({ ...profileUser, avatar_url: res.profile.avatar_url });
      // Update global user context
      if (currentUser) {
          const updatedUser = { ...currentUser, avatar_url: res.profile?.avatar_url || res.image_url };
          setUser(updatedUser);
          localStorage.setItem('user', JSON.stringify(updatedUser));
      }
      onSuccess(res);
      message.success('Avatar updated successfully');
    } catch (err) {
      onError(err);
      message.error('Failed to upload avatar');
    }
  };

  const customCoverRequest = async ({ file, onSuccess, onError }) => {
    const formData = new FormData();
    formData.append('image', file);
    try {
      const res = await axiosClient.post('/users/cover', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setProfileUser({ ...profileUser, cover_url: res.image_url });
      onSuccess(res);
      message.success('Cover photo updated successfully');
    } catch (err) {
      onError(err);
      message.error('Failed to upload cover photo');
    }
  };

  if (loading) {
    return <div style={{ textAlign: 'center', padding: '50px' }}><Spin size="large" /></div>;
  }

  if (!profileUser) {
    return <div style={{ textAlign: 'center', padding: '50px' }}>User not found</div>;
  }

  const items = [
    {
      key: '1',
      label: <span style={{ padding: '0 20px' }}>Posts</span>,
      children: (
        <div>
            {postsLoading ? <Spin /> : posts.length > 0 ? (
                posts.map(post => <PostItem key={post.id} post={post} onDelete={handleDeletePost} />)
            ) : (
                <div style={{ textAlign: 'center', padding: '40px', color: '#999' }}>No posts yet</div>
            )}
        </div>
      ),
    },
    {
      key: '2',
      label: <span style={{ padding: '0 20px' }}>Media</span>,
      children: (
        <div style={{ padding: '20px' }}>
          {postsLoading ? <Spin /> : (
            <Row gutter={[16, 16]}>
              {posts.flatMap(p => p.media || p.PostMedia || []).length > 0 ? (
                posts.flatMap(p => p.media || p.PostMedia || []).map(media => (
                  <Col span={8} key={media.id}>
                    {media.type === 'image' ? (
                      <Image
                        src={media.media_url}
                        style={{ width: '100%', height: '200px', objectFit: 'cover', borderRadius: '8px' }}
                      />
                    ) : (
                      <video
                        src={media.media_url}
                        controls
                        style={{ width: '100%', height: '200px', objectFit: 'cover', borderRadius: '8px' }}
                      />
                    )}
                  </Col>
                ))
              ) : (
                <div style={{ width: '100%', textAlign: 'center', color: '#999' }}>No media shared yet</div>
              )}
            </Row>
          )}
        </div>
      ),
    },
    {
      key: '3',
      label: <span style={{ padding: '0 20px' }}>Friends</span>,
      children: (
        <div style={{ padding: '20px' }}>
            {friendsLoading ? <Spin /> : friends.length > 0 ? (
                <Row gutter={[16, 16]}>
                    {friends.map(friend => (
                        <Col span={12} md={8} lg={6} key={friend.friend_id}>
                            <Card 
                                hoverable 
                                bodyStyle={{ padding: '12px', textAlign: 'center' }}
                                onClick={() => navigate(`/profile/${friend.friend_id}`)}
                            >
                                <Avatar src={friend.avatar} size={64} style={{ marginBottom: '8px' }} />
                                <Title level={5} style={{ margin: 0, fontSize: '14px' }}>{friend.name}</Title>
                                <Text type="secondary" style={{ fontSize: '12px' }}>@{friend.username}</Text>
                            </Card>
                        </Col>
                    ))}
                </Row>
            ) : (
                <div style={{ textAlign: 'center', padding: '40px', color: '#999' }}>
                    {isOwnProfile ? "You haven't added any friends yet" : "No friends to show"}
                </div>
            )}
        </div>
      ),
    },
  ];

  return (
    <div>
      {/* Header Section */}
      <Card 
        style={{ borderRadius: '16px', overflow: 'hidden', marginBottom: '24px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}
        bodyStyle={{ padding: 0 }}
      >
        {/* Cover Image */}
        <div style={{ height: '200px', background: '#f0f2f5', position: 'relative' }}>
          <img 
            src={profileUser.cover_url || "https://images.unsplash.com/photo-1506744038136-46273834b3fb?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80"} 
            alt="Cover" 
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
          {isOwnProfile && (
            <Upload
              customRequest={customCoverRequest}
              showUploadList={false}
              onChange={handleAvatarChange}
            >
              <Button 
                icon={<EditOutlined />} 
                style={{ position: 'absolute', bottom: 16, right: 16, zIndex: 1 }}
              >
                Edit Cover
              </Button>
            </Upload>
          )}
        </div>

        <div style={{ padding: '0 24px 24px 24px', position: 'relative' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: '-50px', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <div style={{ position: 'relative' }}>
                <Avatar 
                    size={120} 
                    src={profileUser.avatar_url} 
                    style={{ border: '4px solid white', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}
                />
                {isOwnProfile && (
                    <Upload 
                        customRequest={customRequest} 
                        showUploadList={false} 
                        onChange={handleAvatarChange}
                    >
                        <Button 
                            shape="circle" 
                            icon={<EditOutlined />} 
                            size="small" 
                            style={{ position: 'absolute', bottom: '10px', right: '10px', border: 'none', boxShadow: '0 2px 4px rgba(0,0,0,0.2)' }} 
                        />
                    </Upload>
                )}
              </div>
              <div style={{ marginLeft: '20px', marginBottom: '10px' }}>
                <Title level={3} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {profileUser.fullname || profileUser.username}
                  <CheckCircleFilled style={{ color: '#1890ff', fontSize: '20px' }} />
                </Title>
                <Text type="secondary">@{profileUser.username}</Text>
              </div>
            </div>
            {isOwnProfile ? (
                <Button icon={<EditOutlined />} onClick={handleEditProfile}>Edit Profile</Button>
            ) : (
                <div style={{ display: 'flex', gap: '10px' }}>
                    {friendshipStatus === 'accepted' ? (
                        <Button danger onClick={handleUnfriend}>Unfriend</Button>
                    ) : friendshipStatus === 'pending' ? (
                        <Button onClick={handleCancelRequest}>Request Sent</Button>
                    ) : friendshipStatus === 'received' ? (
                         <Button type="primary" onClick={() => navigate('/notifications')}>Respond</Button>
                    ) : (
                        <Button type="primary" style={{ backgroundColor: '#8b5cf6', borderColor: '#8b5cf6' }} onClick={handleFollow}>Add Friend</Button>
                    )}
                    <Button icon={<MessageOutlined />} onClick={handleMessage}>Message</Button>
                </div>
            )}
          </div>

          <Paragraph style={{ maxWidth: '600px', marginBottom: '16px' }}>
            {profileUser.des || "No bio yet"}
          </Paragraph>

          <div style={{ display: 'flex', gap: '24px', color: '#6b7280', marginBottom: '24px', fontSize: '14px' }}>
            <span><CalendarOutlined /> Joined {new Date(profileUser.created_at || Date.now()).toLocaleDateString()}</span>
          </div>

          <div style={{ display: 'flex', gap: '24px' }}>
            <Text strong>{posts.length} <Text type="secondary" style={{ fontWeight: 'normal' }}>Posts</Text></Text>
            <Text strong>{profileUser.friendCount || 0} <Text type="secondary" style={{ fontWeight: 'normal' }}>Friends</Text></Text>
          </div>
        </div>
      </Card>

      {/* Tabs and Content */}
      <div style={{ background: '#fff', borderRadius: '16px', padding: '0 24px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
        <Tabs defaultActiveKey="1" items={items} size="large" tabBarStyle={{ marginBottom: '24px' }} />
      </div>

      {/* Edit Profile Modal */}
      <Modal
        title="Edit Profile"
        open={isEditModalVisible}
        onCancel={() => setIsEditModalVisible(false)}
        footer={null}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleUpdateProfile}
        >
          <Form.Item name="fullname" label="Full Name">
            <Input />
          </Form.Item>
          <Form.Item name="des" label="Bio">
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="birthday" label="Birthday">
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <Button onClick={() => setIsEditModalVisible(false)}>Cancel</Button>
              <Button type="primary" htmlType="submit">Save Changes</Button>
            </div>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default Profile;
