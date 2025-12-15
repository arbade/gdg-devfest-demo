return {
  name = "admin-rbac",
  fields = {
    {
      config = {
        type = "record",
        fields = {
          {
            required_roles = {
              type = "array",
              elements = { type = "string" },
              default = { "admin", "super_admin" }
            }
          },
          {
            allow_super_admin = {
              type = "boolean",
              default = true
            }
          }
        }
      }
    }
  }
}
