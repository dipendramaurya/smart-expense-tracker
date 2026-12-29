export default function Button({ children, variant = 'primary', icon: Icon, className = '', ...props }) {
	return <button className={`btn btn-${variant} ${className}`} {...props}>{Icon && <Icon size={17} strokeWidth={2.3} />}{children}</button>;
}
