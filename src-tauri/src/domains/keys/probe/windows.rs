use std::fs::File;
use std::os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle};
use std::ptr::null_mut;

use windows_sys::Win32::{
    Foundation::{ERROR_SUCCESS, LocalFree},
    Security::{
        ACCESS_ALLOWED_ACE, ACE_HEADER, ACL,
        Authorization::{GetSecurityInfo, SE_FILE_OBJECT},
        DACL_SECURITY_INFORMATION, EqualSid, GetAce, GetTokenInformation, INHERIT_ONLY_ACE,
        IsValidAcl, IsValidSid, IsWellKnownSid, OWNER_SECURITY_INFORMATION, PSID,
        SECURITY_MAX_SID_SIZE, TOKEN_QUERY, TOKEN_USER, TokenUser, WinBuiltinAdministratorsSid,
        WinLocalSystemSid,
    },
    System::{
        SystemServices::{ACCESS_ALLOWED_ACE_TYPE, ACCESS_DENIED_ACE_TYPE},
        Threading::{GetCurrentProcess, OpenProcessToken},
    },
};

#[repr(C)]
#[derive(Default)]
struct User {
    token: TOKEN_USER,
    sid: [u32; SECURITY_MAX_SID_SIZE as usize / 4],
}

impl User {
    fn current(&mut self) -> Option<PSID> {
        let mut handle = null_mut();
        let mut len = 0;
        // TokenUser points into the caller's aligned buffer, which must not move.
        unsafe {
            if OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut handle) == 0 {
                return None;
            }
            let token = OwnedHandle::from_raw_handle(handle);
            if GetTokenInformation(
                token.as_raw_handle(),
                TokenUser,
                std::ptr::from_mut(self).cast(),
                size_of::<Self>() as u32,
                &mut len,
            ) == 0
            {
                return None;
            }
            Some(self.token.User.Sid)
        }
    }
}

pub(super) fn private_to_user(file: &File) -> bool {
    let mut user = User::default();
    let Some(sid) = user.current() else {
        return false;
    };
    let mut owner = null_mut();
    let mut acl = null_mut();
    let mut descriptor = null_mut();
    // Owner and ACL borrow the returned descriptor until LocalFree.
    unsafe {
        if GetSecurityInfo(
            file.as_raw_handle(),
            SE_FILE_OBJECT,
            OWNER_SECURITY_INFORMATION | DACL_SECURITY_INFORMATION,
            &mut owner,
            null_mut(),
            &mut acl,
            null_mut(),
            &mut descriptor,
        ) != ERROR_SUCCESS
        {
            return false;
        }
        let safe = !owner.is_null()
            && IsValidSid(owner) != 0
            && EqualSid(owner, sid) != 0
            && restricted(acl, sid);
        LocalFree(descriptor);
        safe
    }
}

unsafe fn restricted(acl: *const ACL, user: PSID) -> bool {
    // GetAce returns DWORD-aligned entries in the live descriptor. Reject
    // unknown grant types rather than assuming their SID layout.
    unsafe {
        if acl.is_null() || IsValidAcl(acl) == 0 {
            return false;
        }
        for index in 0..u32::from((*acl).AceCount) {
            let mut raw = null_mut();
            if GetAce(acl, index, &mut raw) == 0 {
                return false;
            }
            let header = *raw.cast::<ACE_HEADER>();
            if u32::from(header.AceFlags) & INHERIT_ONLY_ACE != 0
                || u32::from(header.AceType) == ACCESS_DENIED_ACE_TYPE
            {
                continue;
            }
            let sid_offset = std::mem::offset_of!(ACCESS_ALLOWED_ACE, SidStart);
            let available = usize::from(header.AceSize).saturating_sub(sid_offset);
            if u32::from(header.AceType) != ACCESS_ALLOWED_ACE_TYPE || available < 8 {
                return false;
            }
            let sid = raw.add(sid_offset);
            let subauthorities = *sid.cast::<u8>().add(1);
            if 8 + usize::from(subauthorities) * 4 > available {
                return false;
            }
            if IsValidSid(sid) == 0
                || (EqualSid(user, sid) == 0
                    && IsWellKnownSid(sid, WinLocalSystemSid) == 0
                    && IsWellKnownSid(sid, WinBuiltinAdministratorsSid) == 0)
            {
                return false;
            }
        }
        true
    }
}

#[cfg(test)]
pub(super) fn set_fixture_permissions(path: &std::path::Path, shared: bool) {
    use std::os::windows::fs::OpenOptionsExt;
    use windows_sys::Win32::{
        Security::{
            ACL_REVISION, AddAccessAllowedAce, Authorization::SetSecurityInfo, CreateWellKnownSid,
            InitializeAcl, PROTECTED_DACL_SECURITY_INFORMATION, WinWorldSid,
        },
        Storage::FileSystem::{FILE_ALL_ACCESS, FILE_GENERIC_READ, WRITE_DAC},
    };

    let file = File::options().access_mode(WRITE_DAC).open(path).unwrap();
    let mut user = User::default();
    let sid = user.current().unwrap();
    let mut storage = [0u32; 64];
    let acl = storage.as_mut_ptr().cast();
    let mut world = [0u32; SECURITY_MAX_SID_SIZE as usize / 4];
    let world = world.as_mut_ptr().cast();
    let mut size = SECURITY_MAX_SID_SIZE;
    unsafe {
        assert_ne!(
            InitializeAcl(acl, size_of_val(&storage) as u32, ACL_REVISION),
            0
        );
        assert_ne!(
            AddAccessAllowedAce(acl, ACL_REVISION, FILE_ALL_ACCESS, sid),
            0
        );
        if shared {
            assert_ne!(
                CreateWellKnownSid(WinWorldSid, null_mut(), world, &mut size),
                0
            );
            assert_ne!(
                AddAccessAllowedAce(acl, ACL_REVISION, FILE_GENERIC_READ, world),
                0
            );
        }
        assert_eq!(
            SetSecurityInfo(
                file.as_raw_handle(),
                SE_FILE_OBJECT,
                DACL_SECURITY_INFORMATION | PROTECTED_DACL_SECURITY_INFORMATION,
                null_mut(),
                null_mut(),
                acl,
                null_mut()
            ),
            ERROR_SUCCESS
        );
    }
}
