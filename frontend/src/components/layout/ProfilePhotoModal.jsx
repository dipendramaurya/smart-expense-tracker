import { useRef, useState } from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import api from '../../api/axiosInstance';
import Button from '../common/Button';
import Modal from '../common/Modal';
import './ProfilePhotoModal.css';

function compressImage(file) {
	return new Promise((resolve, reject) => {
		const imageUrl = URL.createObjectURL(file);
		const image = new Image();
		image.onload = () => {
			const scale = Math.min(1, 384 / Math.max(image.width, image.height));
			const canvas = document.createElement('canvas');
			canvas.width = Math.round(image.width * scale);
			canvas.height = Math.round(image.height * scale);
			canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
			URL.revokeObjectURL(imageUrl);
			const result = canvas.toDataURL('image/jpeg', 0.8);
			if (result.length > 700_000) reject(new Error('This photo is too detailed to compress. Choose another image.'));
			else resolve(result);
		};
		image.onerror = () => {
			URL.revokeObjectURL(imageUrl);
			reject(new Error('This image could not be opened.'));
		};
		image.src = imageUrl;
	});
}

export default function ProfilePhotoModal({ open, user, onClose, onSaved }) {
	const inputRef = useRef(null);
	const [preview, setPreview] = useState('');
	const [removePhoto, setRemovePhoto] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const initials = user?.name?.trim()?.slice(0, 1).toUpperCase() || 'M';

	const close = () => {
		setPreview('');
		setRemovePhoto(false);
		setError('');
		onClose();
	};

	const choosePhoto = async (event) => {
		const file = event.target.files?.[0];
		event.target.value = '';
		if (!file) return;
		if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
			setError('Choose a JPEG, PNG or WebP photo under 10 MB.');
			return;
		}
		try {
			setError('');
			setPreview(await compressImage(file));
			setRemovePhoto(false);
		} catch (imageError) {
			setError(imageError.message);
		}
	};

	const save = async () => {
		setBusy(true);
		setError('');
		try {
			const { data } = await api.patch('/auth/profile/avatar', { avatar: removePhoto ? null : preview || user?.avatar || null });
			onSaved(data.data);
			close();
		} catch (requestError) {
			setError(requestError.response?.data?.message || 'Could not save your profile photo.');
		} finally {
			setBusy(false);
		}
	};

	return <Modal open={open} title="Profile photo" onClose={close}>
		<div className="profile-photo-editor">
			<div className="profile-photo-preview">{preview || (!removePhoto && user?.avatar) ? <img src={preview || user.avatar} alt="Profile preview" /> : <span>{initials}</span>}</div>
			<p>Make this account feel like yours.</p>
			<input ref={inputRef} className="profile-photo-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={choosePhoto} />
			<div className="profile-photo-actions"><Button type="button" icon={ImagePlus} variant="ghost" onClick={() => inputRef.current?.click()}>Choose photo</Button>{user?.avatar && !preview && !removePhoto && <Button type="button" icon={Trash2} variant="ghost" onClick={() => setRemovePhoto(true)}>Remove</Button>}</div>
			{error && <p className="profile-photo-error" role="alert">{error}</p>}
			<div className="modal-actions"><Button type="button" variant="ghost" onClick={close}>Cancel</Button><Button type="button" icon={Upload} onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save photo'}</Button></div>
		</div>
	</Modal>;
}