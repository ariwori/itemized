package api

import "strings"

// Built-in starter taxonomy translations.
//
// Keep these maps in their own file so upstream changes to onboarding.go and
// the English starter taxonomy are preserved across upgrades. Unknown entries
// are passed through unchanged, so new upstream categories/locations remain as
// English defaults until a translation is added here.
var starterCategoryNamesZhCN = map[string]string{
	"Groceries":                  "食品杂货",
	"Baked Goods":                "烘焙食品",
	"Baking Essentials":          "烘焙原料",
	"Beer, Wine, & Spirits":      "啤酒、葡萄酒与烈酒",
	"Beverages":                  "饮品",
	"Breakfast":                  "早餐食品",
	"Canned Goods & Soups":       "罐头与汤类",
	"Condiments & Sauces":        "调味品与酱料",
	"Dairy & Eggs":               "乳制品与蛋类",
	"Delicatessen":               "熟食",
	"Dry Goods, Grains, & Pasta": "干货、谷物与意面",
	"Frozen Foods":               "冷冻食品",
	"Herbs & Spices":             "香草与香料",
	"Meat & Seafood":             "肉类与海鲜",
	"Oils & Vinegars":            "食用油与醋",
	"Prepared Foods":             "预制食品",
	"Produce":                    "果蔬",
	"Snacks & Candy":             "零食与糖果",
	"Household":                  "家居用品",
	"Beauty & Personal Care":     "美容与个人护理",
	"Cleaning Supplies":          "清洁用品",
	"Medical Supplies":           "医疗用品",
	"Office & Craft":             "办公与手工用品",
	"Paper Goods":                "纸品",
}

var starterLocationNamesZhCN = map[string]string{
	"Kitchen":       "厨房",
	"Pantry":        "食品储藏柜",
	"Refrigerator":  "冰箱",
	"Freezer":       "冷冻室",
	"Cabinets":      "橱柜",
	"Garage":        "车库",
	"Chest Freezer": "卧式冰柜",
	"Storage":       "储物区",
	"Bathroom":      "卫生间",
	"Cabinet":       "浴室柜",
	"Laundry":       "洗衣房",
}

var starterLocationPathsZhCN = map[string]string{
	"Kitchen":                "厨房",
	"Kitchen > Pantry":       "厨房 > 食品储藏柜",
	"Kitchen > Refrigerator": "厨房 > 冰箱",
	"Kitchen > Freezer":      "厨房 > 冷冻室",
	"Kitchen > Cabinets":     "厨房 > 橱柜",
	"Garage":                 "车库",
	"Garage > Chest Freezer": "车库 > 卧式冰柜",
	"Garage > Storage":       "车库 > 储物区",
	"Bathroom":               "卫生间",
	"Bathroom > Cabinet":     "卫生间 > 浴室柜",
	"Laundry":                "洗衣房",
}

func isChineseStarterLanguage(language string) bool {
	return strings.HasPrefix(strings.ToLower(strings.TrimSpace(language)), "zh")
}

func translateStarterName(name string, translations map[string]string) string {
	if translated, ok := translations[name]; ok {
		return translated
	}
	return name
}

func localizeStarterCategoriesZhCN(nodes []starterCategoryNode) []starterCategoryNode {
	out := make([]starterCategoryNode, 0, len(nodes))
	for _, node := range nodes {
		out = append(out, starterCategoryNode{
			Name:                translateStarterName(node.Name, starterCategoryNamesZhCN),
			DefaultLocationPath: localizeStarterLocationPathZhCN(node.DefaultLocationPath),
			Children:            localizeStarterCategoriesZhCN(node.Children),
		})
	}
	return out
}

func localizeStarterLocationsZhCN(nodes []starterLocationNode) []starterLocationNode {
	out := make([]starterLocationNode, 0, len(nodes))
	for _, node := range nodes {
		out = append(out, starterLocationNode{
			Name:      translateStarterName(node.Name, starterLocationNamesZhCN),
			IsFreezer: node.IsFreezer,
			Children:  localizeStarterLocationsZhCN(node.Children),
		})
	}
	return out
}

func localizeStarterLocationPathZhCN(path string) string {
	if path == "" {
		return ""
	}
	if translated, ok := starterLocationPathsZhCN[path]; ok {
		return translated
	}
	parts := strings.Split(path, " > ")
	for i, part := range parts {
		parts[i] = translateStarterName(part, starterLocationNamesZhCN)
	}
	return strings.Join(parts, " > ")
}
