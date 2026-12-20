use std::ffi::{c_int, c_uint, c_void};
use std::fs::File;
use std::io::{Error, ErrorKind};
use std::os::fd::AsRawFd;
use std::ptr;

unsafe extern "C" {
    fn acl_get_fd(fd: c_int) -> *mut c_void;
    fn acl_get_entry(acl: *mut c_void, index: c_int, entry: *mut *mut c_void) -> c_int;
    fn acl_get_tag_type(entry: *mut c_void, tag: *mut c_uint) -> c_int;
    fn acl_free(acl: *mut c_void) -> c_int;
}

// Darwin grants can override mode bits. A normal home may deny deletion.
pub(super) fn no_grants(file: &File) -> bool {
    const ACL_FIRST_ENTRY: c_int = 0;
    const ACL_NEXT_ENTRY: c_int = -1;
    const ACL_EXTENDED_DENY: c_uint = 2;
    // SAFETY: the fd stays live; entries borrow the ACL, freed once after iteration.
    unsafe {
        let acl = acl_get_fd(file.as_raw_fd());
        if acl.is_null() {
            return Error::last_os_error().kind() == ErrorKind::NotFound;
        }
        let mut index = ACL_FIRST_ENTRY;
        let safe = loop {
            let mut entry = ptr::null_mut();
            if acl_get_entry(acl, index, &mut entry) != 0 {
                // Darwin returns EINVAL for the first index past the end.
                break Error::last_os_error().kind() == ErrorKind::InvalidInput;
            }
            let mut tag = 0;
            if acl_get_tag_type(entry, &mut tag) != 0 || tag != ACL_EXTENDED_DENY {
                break false;
            }
            index = ACL_NEXT_ENTRY;
        };
        acl_free(acl);
        safe
    }
}
